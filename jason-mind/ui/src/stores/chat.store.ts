import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { buildSystemMessage } from '@/features/chat/domain/harness'
import type { ChatMessage, ChatModel } from '@/features/chat/domain/chat-types'
import { chatContextService } from '@/features/chat/services/chat-context.service'
import { chatGptService } from '@/features/chat/services/chatgpt.service'
import type { ChatGptStatus } from '@/features/chat/services/chatgpt.service'

const KEY = 'mind-ui.chat'
const HISTORY_LIMIT = 12

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
  /** Só nas respostas: os agentes cujo estado foi junto e as medidas da chamada. */
  agents?: string[]
  stats?: { totalMs: number; evalCount: number; promptEvalCount: number }
  error?: boolean
}

export interface ContextPart {
  label: string
  chars: number
  /** Agrupa as partes na janela de contexto: harness, estado de um agente, conversa ou pergunta. */
  kind: 'harness' | 'state' | 'history' | 'question'
}

export interface ChatContext {
  agents: string[]
  system: string
  parts: ContextPart[]
  historyMessages: number
  /** Medidas reais do ChatGPT para esta chamada, quando ela termina. */
  stats?: { totalMs: number; evalCount: number; promptEvalCount: number }
}

/** Um agente da pergunta e o ciclo do estado dele (nulo = o mais novo). */
export interface ChatTarget {
  agent: string
  cycle: number | null
}

function load(): { chatgptModel: string; numCtx: number } {
  const fallback = { chatgptModel: '', numCtx: 16384 }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { chatgptModel: saved.chatgptModel ?? fallback.chatgptModel, numCtx: saved.numCtx ?? fallback.numCtx }
  } catch {
    return fallback
  }
}

/** Chat com o LLM sobre o estado mental de um ou mais agentes: a cada pergunta vai o estado de cada um, no formato Mind State v1. */
/** A linha do "Resumo" do bloco de um agente que descreve a intenção ativa, para o índice dos agentes. */
function summaryLine(doc: string): string {
  const line = doc.split('\n').find((l) => l.startsWith('- Intenção `') || l.startsWith('- Intenções'))
  return line ? line.replace(/^- /, '') : 'sem intenção ativa'
}

export const useChatStore = defineStore('chat', () => {
  const saved = load()
  /** O modelo escolhido e a lista que a conta ChatGPT conectada oferece. */
  const model = ref(saved.chatgptModel)
  const chatgpt = ref<ChatGptStatus | null>(null)
  const chatgptError = ref<string | null>(null)
  /** Verdadeiro depois de um Cancel, até um novo login: a espera some da tela mesmo que o Mind API ainda guarde a tentativa. */
  const signInCancelled = ref(false)
  const models = ref<ChatModel[]>([])
  /** Tamanho de contexto que o medidor usa como 100%; o ChatGPT não o recebe. */
  const numCtx = ref(saved.numCtx)
  const modelsError = ref<string | null>(null)
  /** Agentes escolhidos no "+" do chat; nulo acompanha o agente em foco da UI. */
  const agents = ref<string[] | null>(null)
  /** Uma conversa só, mesmo com vários agentes. */
  const turns = reactive<ChatTurn[]>([])
  const context = ref<ChatContext | null>(null)
  const busy = ref(false)
  const showSettings = ref(false)
  let controller: AbortController | null = null

  watch([model, numCtx], () => localStorage.setItem(KEY, JSON.stringify({ chatgptModel: model.value, numCtx: numCtx.value })))

  async function refreshModels() {
    try {
      await refreshChatGpt()
      models.value = chatgpt.value?.connected ? (await chatGptService.models()).map((m) => ({ name: m.slug, label: m.displayName })) : []
      modelsError.value = null
      if (models.value.length && !models.value.some((m) => m.name === model.value)) model.value = models.value[0]!.name
    } catch (cause) {
      models.value = []
      modelsError.value = cause instanceof Error ? cause.message : 'Falha ao listar os modelos.'
    }
  }

  async function refreshChatGpt() {
    try {
      chatgpt.value = await chatGptService.status()
      chatgptError.value = null
    } catch (cause) {
      chatgpt.value = null
      chatgptError.value = cause instanceof Error ? cause.message : 'O Mind API não respondeu.'
    }
  }

  /** Abre o login da OpenAI no navegador; a volta chega pela URL da UI (`?chatgpt=connected`). */
  async function connectChatGpt(): Promise<string | null> {
    signInCancelled.value = false
    try {
      const out = await chatGptService.connect()
      chatgptError.value = null
      return out && !out.opened ? out.authorizationUrl : null
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : 'Falha ao iniciar o login.'
      return null
    }
  }

  /** Desiste do login que espera o navegador e volta ao estado sem conta. */
  async function cancelChatGptSignIn() {
    signInCancelled.value = true
    chatgptError.value = null
    try {
      chatgpt.value = await chatGptService.cancel()
    } catch {
      /* o Mind API pode não ter a rota (versão antiga): a UI volta ao início do mesmo jeito */
    }
  }

  async function disconnectChatGpt() {
    try {
      chatgpt.value = await chatGptService.disconnect()
      models.value = []
      showSettings.value = false
      clear()
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : 'Falha ao desconectar.'
    }
  }

  /** Lê o resultado do login que a volta da OpenAI deixou na URL e o tira dela. */
  function consumeSignInResult() {
    const url = new URL(window.location.href)
    const result = url.searchParams.get('chatgpt')
    if (!result) return
    if (result !== 'connected') chatgptError.value = `O login no ChatGPT não terminou (${url.searchParams.get('reason') ?? 'motivo desconhecido'}).`
    url.searchParams.delete('chatgpt')
    url.searchParams.delete('reason')
    window.history.replaceState(window.history.state, '', url.toString())
    showSettings.value = true
    void refreshModels()
  }

  function clear() {
    turns.splice(0, turns.length)
    context.value = null
  }

  function stop() {
    controller?.abort()
  }

  /** Envia a pergunta com o estado de cada agente de `targets`, cada um no ciclo pedido. */
  async function send(targets: ChatTarget[], question: string) {
    const text = question.trim()
    if (!text || !targets.length || busy.value) return
    turns.push({ role: 'user', content: text, agents: targets.map((t) => t.agent) })
    const answer: ChatTurn = reactive({ role: 'assistant', content: '' })
    turns.push(answer)
    busy.value = true
    controller = new AbortController()
    try {
      const documents = await Promise.all(
        targets.map(async ({ agent, cycle }) => {
          const res = await chatContextService.find(agent, cycle)
          if (!res.data || res.data.cycle === null) throw new Error(`O Mind API não devolveu o contexto de ${agent}.`)
          return { agent, cycle: res.data.cycle, text: res.data.text }
        }),
      )
      const names = documents.map((d) => d.agent)
      const index = documents.map((d) => `- ${d.agent} (ciclo ${d.cycle}): ${summaryLine(d.text)}`).join('\n')
      const document =
        documents.length > 1
          ? `Esta pergunta traz o estado de ${documents.length} agentes: ${documents.map((d) => `${d.agent} (ciclo ${d.cycle})`).join(', ')}. Há um bloco "ESTADO MENTAL" por agente, separados por "=====".\n\nÍndice dos agentes:\n${index}\n\n=====\n\n${documents.map((d) => d.text).join('\n\n=====\n\n')}`
          : documents[0]!.text
      const userText = names.length > 1 ? `${text}\n\n(Agentes selecionados: ${names.join(', ')}.)` : text
      const history = turns.slice(0, -2).filter((t) => !t.error && t.content).slice(-HISTORY_LIMIT)
      const harness = buildSystemMessage(document)
      const messages: ChatMessage[] = [{ role: 'system', content: harness.system }, ...history.map((t) => ({ role: t.role, content: t.content })), { role: 'user', content: userText }]
      context.value = {
        agents: targets.map((t) => t.agent),
        system: harness.system,
        parts: [
          ...harness.parts.map((p) => ({ label: p.label, chars: p.text.length, kind: 'harness' as const })),
          ...documents.map((d) => ({ label: `${d.agent} · ciclo ${d.cycle}`, chars: d.text.length, kind: 'state' as const })),
          { label: `Conversa (${history.length} mensagens)`, chars: history.reduce((n, t) => n + t.content.length, 0), kind: 'history' as const },
          { label: 'Pergunta', chars: userText.length, kind: 'question' as const },
        ],
        historyMessages: history.length,
      }
      answer.agents = targets.map((t) => t.agent)
      answer.stats = await chatGptService.respond(
        { model: model.value, instructions: harness.system, input: messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })) },
        (t) => (answer.content += t),
        controller.signal,
      )
      if (context.value) context.value.stats = answer.stats
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        if (!answer.content) answer.content = '(interrompido)'
      } else {
        answer.error = true
        answer.content = `${answer.content}${answer.content ? '\n\n' : ''}Falha: ${cause instanceof Error ? cause.message : 'erro desconhecido'}`
      }
    } finally {
      busy.value = false
      controller = null
    }
  }

  return {
    model, numCtx, models, modelsError, agents, turns, context, busy, showSettings,
    chatgpt, chatgptError, signInCancelled, refreshModels, refreshChatGpt, connectChatGpt, cancelChatGptSignIn, disconnectChatGpt, consumeSignInResult, clear, stop, send,
  }
})
