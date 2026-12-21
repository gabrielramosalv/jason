import { computed, reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { buildSystemMessage } from '@/features/chat/domain/harness'
import { ollamaService } from '@/features/chat/services/ollama.service'
import type { ChatMessage, OllamaModel } from '@/features/chat/services/ollama.service'
import { chatContextService } from '@/features/chat/services/chat-context.service'
import { chatGptService } from '@/features/chat/services/chatgpt.service'
import type { ChatGptStatus } from '@/features/chat/services/chatgpt.service'

/** Quem responde: o Ollama configurado ou a conta ChatGPT conectada no Mind API. */
export type ChatProvider = 'ollama' | 'chatgpt'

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
  glossary: string[]
  system: string
  parts: ContextPart[]
  historyMessages: number
  /** Medidas reais do Ollama para esta chamada, quando ela termina. */
  stats?: { totalMs: number; evalCount: number; promptEvalCount: number }
}

/** Um agente da pergunta e o ciclo do estado dele (nulo = o mais novo). */
export interface ChatTarget {
  agent: string
  cycle: number | null
}

function load(): { baseUrl: string; model: string; numCtx: number; temperature: number; provider: ChatProvider; chatgptModel: string } {
  const fallback = { baseUrl: 'http://127.0.0.1:11434', model: 'ministral-3:8b', numCtx: 16384, temperature: 0, provider: 'ollama' as ChatProvider, chatgptModel: '' }
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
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
  const baseUrl = ref(saved.baseUrl)
  const provider = ref<ChatProvider>(saved.provider)
  const ollamaModel = ref(saved.model)
  const chatgptModel = ref(saved.chatgptModel)
  const chatgpt = ref<ChatGptStatus | null>(null)
  const chatgptError = ref<string | null>(null)
  const ollamaModels = ref<OllamaModel[]>([])
  const chatgptModels = ref<OllamaModel[]>([])
  /** O modelo e a lista do provedor ativo; o Ollama e o ChatGPT guardam cada um a sua escolha. */
  const model = computed({
    get: () => (provider.value === 'chatgpt' ? chatgptModel.value : ollamaModel.value),
    set: (value: string) => {
      if (provider.value === 'chatgpt') chatgptModel.value = value
      else ollamaModel.value = value
    },
  })
  const models = computed(() => (provider.value === 'chatgpt' ? chatgptModels.value : ollamaModels.value))
  const numCtx = ref(saved.numCtx)
  const temperature = ref(saved.temperature)
  const modelsError = ref<string | null>(null)
  /** Agentes escolhidos no "+" do chat; nulo acompanha o agente em foco da UI. */
  const agents = ref<string[] | null>(null)
  /** Uma conversa só, mesmo com vários agentes. */
  const turns = reactive<ChatTurn[]>([])
  const context = ref<ChatContext | null>(null)
  const busy = ref(false)
  const showSettings = ref(false)
  let controller: AbortController | null = null

  watch([baseUrl, ollamaModel, chatgptModel, provider, numCtx, temperature], () =>
    localStorage.setItem(KEY, JSON.stringify({ baseUrl: baseUrl.value, model: ollamaModel.value, chatgptModel: chatgptModel.value, provider: provider.value, numCtx: numCtx.value, temperature: temperature.value })),
  )
  watch(provider, () => void refreshModels())

  async function refreshModels() {
    try {
      if (provider.value === 'chatgpt') {
        await refreshChatGpt()
        chatgptModels.value = chatgpt.value?.connected ? (await chatGptService.models()).map((m) => ({ name: m.slug, label: m.displayName })) : []
      } else {
        ollamaModels.value = await ollamaService.models(baseUrl.value)
      }
      modelsError.value = null
      if (models.value.length && !models.value.some((m) => m.name === model.value)) model.value = models.value[0]!.name
    } catch (cause) {
      if (provider.value === 'chatgpt') chatgptModels.value = []
      else ollamaModels.value = []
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
    try {
      const out = await chatGptService.connect()
      chatgptError.value = null
      return out && !out.opened ? out.authorizationUrl : null
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : 'Falha ao iniciar o login.'
      return null
    }
  }

  async function disconnectChatGpt() {
    try {
      chatgpt.value = await chatGptService.disconnect()
      chatgptModels.value = []
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : 'Falha ao desconectar.'
    }
  }

  /** Lê o resultado do login que a volta da OpenAI deixou na URL e o tira dela. */
  function consumeSignInResult() {
    const url = new URL(window.location.href)
    const result = url.searchParams.get('chatgpt')
    if (!result) return
    if (result === 'connected') provider.value = 'chatgpt'
    else chatgptError.value = `O login no ChatGPT não terminou (${url.searchParams.get('reason') ?? 'motivo desconhecido'}).`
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
      const userText = names.length > 1 ? `${text}\n\n(Agentes selecionados: ${names.join(', ')}. Se a pergunta não nomear um agente, responda para cada um, com uma seção por agente.)` : text
      const history = turns.slice(0, -2).filter((t) => !t.error && t.content).slice(-HISTORY_LIMIT)
      const harness = buildSystemMessage(document, [...history.map((t) => t.content), text].join('\n'))
      const messages: ChatMessage[] = [{ role: 'system', content: harness.system }, ...history.map((t) => ({ role: t.role, content: t.content })), { role: 'user', content: userText }]
      context.value = {
        agents: targets.map((t) => t.agent),
        glossary: harness.glossary,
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
      answer.stats =
        provider.value === 'chatgpt'
          ? await chatGptService.respond(
              { model: model.value, instructions: harness.system, input: messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })) },
              (t) => (answer.content += t),
              controller.signal,
            )
          : await ollamaService.chat(baseUrl.value, { model: model.value, messages, numCtx: numCtx.value, temperature: temperature.value }, (t) => (answer.content += t), controller.signal)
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
    baseUrl, provider, model, numCtx, temperature, models, modelsError, agents, turns, context, busy, showSettings,
    chatgpt, chatgptError, refreshModels, refreshChatGpt, connectChatGpt, disconnectChatGpt, consumeSignInResult, clear, stop, send,
  }
})
