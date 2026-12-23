import { reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { locale, t } from '@/shared/i18n'
import type { ChatStats } from '@/features/chat/domain/chat-types'
import type { ChatConversationOut, ChatConversationSummary } from '@/features/chat/services/chatgpt.service'
import { useAiStore } from '@/stores/ai.store'
import { ChatGptError, USAGE_LIMIT_CODE, chatGptService } from '@/features/chat/services/chatgpt.service'

/** Uma consulta do modelo ao Mind API: em andamento, concluída ou com falha. */
export interface ChatToolUse {
  id?: string
  name: string
  arguments: string
  status: 'running' | 'done' | 'failed'
  error?: string
  output?: string
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
  /** Só nas respostas: os agentes cujo estado foi junto e as medidas da chamada. */
  agents?: string[]
  stats?: ChatStats
  /** Consultas ao Mind API que o modelo fez para responder, na ordem. */
  tools?: ChatToolUse[]
  /** Em que ponto a resposta está enquanto chega: preparando o contexto, esperando o modelo, consultando o Mind API ou escrevendo. */
  phase?: 'context' | 'thinking' | 'tool' | 'writing'
  error?: boolean
  /** A falha foi o limite de uso do plano: a tela oferece "Manage usage". */
  limit?: boolean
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
  stats?: ChatStats
}

/** Um agente da pergunta e o ciclo do estado dele (nulo = o mais novo). */
export interface ChatTarget {
  agent: string
  cycle: number | null
}

/** Converte um turno guardado pelo Mind API no turno que a UI mostra. */
function toTurn(turn: ChatConversationOut['turns'][number]): ChatTurn {
  if (turn.role === 'USER') return { role: 'user', content: turn.text, agents: turn.targets.map((t) => t.agent) }
  return {
    role: 'assistant',
    content: turn.text || (turn.failed ? '(interrompido)' : ''),
    agents: turn.targets.map((t) => t.agent),
    error: turn.failed && !turn.text ? true : undefined,
    tools: turn.tools.map((t) => ({ name: t.name, arguments: t.arguments, status: t.failed ? 'failed' : 'done', error: t.error ?? undefined, output: t.output ?? undefined })),
    stats: turn.stats
      ? { totalMs: turn.stats.totalMs, promptEvalCount: turn.stats.promptTokens, evalCount: turn.stats.answerTokens, lastPromptCount: turn.stats.lastPrompt, lastEvalCount: turn.stats.lastAnswer }
      : undefined,
  }
}

/** Chat com o LLM sobre o estado mental de um ou mais agentes: o Mind API monta o prompt com o harness e o estado de cada um. */
export const useChatStore = defineStore('chat', () => {
  const ai = useAiStore()
  /** Agentes escolhidos no "+" do chat; nulo = todos os agentes (o padrão), a menos que a pessoa selecione um na barra lateral. */
  const agents = ref<string[] | null>(null)
  /** Uma conversa só, mesmo com vários agentes. */
  const turns = reactive<ChatTurn[]>([])
  /** Id da conversa guardada no Mind API; nulo até a primeira resposta ou depois de limpar. */
  const conversationId = ref<string | null>(null)
  /** A tela do chat: a lista das conversas, ou uma conversa aberta. Fica enquanto a página está aberta; ao recarregar abre na lista. */
  const view = ref<'list' | 'conversation'>('list')
  /** Nome da conversa aberta, dado pelo modelo a partir da primeira pergunta; vazio até chegar. */
  const title = ref('')
  const context = ref<ChatContext | null>(null)
  const busy = ref(false)
  /** Conversas abertas no Mind API (o histórico do chat), a mais recente primeiro, e o limite que ele guarda. */
  const conversations = ref<ChatConversationSummary[]>([])
  const conversationLimit = ref(0)
  /** Perguntas sugeridas pelo modelo para o escopo atual (o sistema ou um agente); vazio enquanto não chegam ou se falharem. */
  const suggestions = ref<string[]>([])
  const suggestionsLoading = ref(false)
  const suggestionCache = new Map<string, string[]>()
  let suggestionRun = 0
  let controller: AbortController | null = null

  /** Sem conta conectada não há conversa: sair da conta (ou perdê-la) apaga o chat; ao conectar, carrega a lista. */
  watch(() => ai.chatgpt?.connected, (on) => {
    if (on === false) {
      clear()
      view.value = 'list'
      conversations.value = []
    } else if (on) {
      void loadConversations()
    }
  }, { immediate: true })

  /** Esvazia a conversa aberta; as guardadas no Mind API continuam na lista. */
  function clear() {
    turns.splice(0, turns.length)
    context.value = null
    conversationId.value = null
    title.value = ''
  }

  /** Volta à lista das conversas; uma resposta em andamento é interrompida (o Mind API guarda o que já chegou). */
  function showList() {
    stop()
    clear()
    view.value = 'list'
    void loadConversations()
  }

  async function loadConversations() {
    try {
      const out = await chatGptService.conversations()
      conversations.value = out.conversations
      conversationLimit.value = out.limit
    } catch {
      /* a lista é só uma conveniência: sem ela o chat segue funcionando */
    }
  }

  /** Carrega uma conversa do Mind API e entra nela. */
  async function openConversation(id: string) {
    if (busy.value) return
    const conversation = await chatGptService.conversation(id)
    turns.splice(0, turns.length, ...conversation.turns.map(toTurn))
    context.value = null
    conversationId.value = conversation.id
    title.value = conversation.title
    view.value = 'conversation'
  }

  async function deleteConversation(id: string) {
    await chatGptService.deleteConversation(id)
    if (conversationId.value === id) {
      stop()
      clear()
      view.value = 'list'
    }
    await loadConversations()
  }

  /** Pede ao modelo as perguntas do escopo; a falha não é mostrada: a tela cai nas perguntas fixas. */
  async function loadSuggestions(agent: string | null, refresh = false) {
    const key = `${ai.model}|${agent ?? '*'}|${locale.value}`
    const cached = suggestionCache.get(key)
    if (!refresh && cached) {
      suggestions.value = cached
      return
    }
    const mine = ++suggestionRun
    suggestionsLoading.value = true
    try {
      const questions = await chatGptService.suggestions(ai.model, agent, locale.value, refresh)
      if (mine !== suggestionRun) return
      if (questions.length) suggestionCache.set(key, questions)
      suggestions.value = questions
    } catch {
      if (mine === suggestionRun) suggestions.value = []
    } finally {
      if (mine === suggestionRun) suggestionsLoading.value = false
    }
  }

  function stop() {
    controller?.abort()
  }

  /** Envia a pergunta com o estado de cada agente de `targets`, cada um no ciclo pedido. */
  async function send(targets: ChatTarget[], question: string) {
    const text = question.trim()
    if (!text || busy.value) return
    /** Perguntar na lista cria uma conversa nova e já entra nela. */
    if (view.value === 'list') {
      clear()
      view.value = 'conversation'
    }
    turns.push({ role: 'user', content: text, agents: targets.map((t) => t.agent) })
    const answer: ChatTurn = reactive({ role: 'assistant', content: '', phase: 'context' })
    turns.push(answer)
    busy.value = true
    controller = new AbortController()
    try {
      answer.agents = targets.map((t) => t.agent)
      answer.stats = await chatGptService.respond(
        { model: ai.model, question: text, conversationId: conversationId.value, targets, language: locale.value },
        (t) => {
          answer.phase = 'writing'
          answer.content += t
        },
        (sent) => {
          conversationId.value = sent.conversationId
          answer.agents = sent.agents
          answer.phase = 'thinking'
          context.value = { agents: sent.agents, system: sent.instructions, parts: sent.parts, historyMessages: sent.historyMessages }
        },
        (call) => {
          answer.tools = [...(answer.tools ?? []), { ...call, status: 'running' }]
          answer.phase = 'tool'
        },
        (done) => {
          const use = (answer.tools ?? []).find((u) => u.status === 'running' && (done.id ? u.id === done.id : u.name === done.name))
          if (use) {
            use.status = done.ok ? 'done' : 'failed'
            use.error = done.error
            use.output = done.output
          }
          if (!(answer.tools ?? []).some((u) => u.status === 'running')) answer.phase = 'thinking'
        },
        (named) => {
          if (named.conversationId === conversationId.value) title.value = named.title
        },
        controller.signal,
      )
      if (context.value) context.value.stats = answer.stats
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') {
        if (!answer.content) answer.content = t('chat.interrupted')
      } else {
        answer.error = true
        answer.limit = cause instanceof ChatGptError && cause.code === USAGE_LIMIT_CODE
        answer.content = `${answer.content}${answer.content ? '\n\n' : ''}${t('chat.failure', { message: cause instanceof Error ? cause.message : t('chat.unknownError') })}`
      }
    } finally {
      answer.phase = undefined
      for (const use of answer.tools ?? []) if (use.status === 'running') use.status = 'failed'
      busy.value = false
      controller = null
      void loadConversations()
    }
  }

  return { agents, turns, context, busy, conversations, conversationLimit, conversationId, view, title, suggestions, suggestionsLoading, loadSuggestions, clear, showList, loadConversations, openConversation, deleteConversation, stop, send }
})
