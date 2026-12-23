import { API_CONTEXT } from '@/config/api-context'
import { httpClient } from '@/shared/api'
import { t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import type { ChatStats } from '../domain/chat-types'

/** Estado da conta ChatGPT desta máquina, como o Mind API informa (sem nenhum token). */
export interface ChatGptStatus {
  connected: boolean
  planUsage: boolean
  email: string | null
  expiresInSeconds: number | null
  pending: boolean
  storageAvailable: boolean
}

export interface ChatGptModel {
  slug: string
  displayName: string
  contextWindow?: number | null
}

/** Pergunta ao modelo: o Mind API guarda a conversa e monta o prompt (harness e estado de cada agente); a UI manda só o que a pessoa escreveu. */
export interface ChatGptQuestion {
  model: string
  question: string
  /** Conversa que a pergunta continua; nulo começa uma nova. */
  conversationId: string | null
  targets: { agent: string; cycle: number | null }[]
  /** Idioma da interface (`pt` ou `en`): o Mind API o usa nas respostas. */
  language: string
}

/** Consulta ao Mind API que o modelo pediu, no evento `mind.tool`. */
export interface ChatGptToolCall {
  id?: string
  name: string
  arguments: string
}

/** O fim de uma consulta (evento `mind.tool.done`): `ok` falso quando o resultado começou com "Falha:". */
export interface ChatGptToolDone {
  id?: string
  name: string
  ok: boolean
  error?: string
  /** O resultado que o modelo recebeu (cortado pelo Mind API em 24 000 caracteres). */
  output?: string
}

/** Uma conversa na lista de conversas abertas do Mind API. */
export interface ChatConversationSummary {
  id: string
  title: string
  updatedAt: number
  messages: number
}

export interface ChatConversationsOut {
  conversations: ChatConversationSummary[]
  /** Quantas conversas o Mind API guarda; além disso a menos usada some. */
  limit: number
}

/** Um turno guardado pelo Mind API: a pergunta, ou a resposta com as consultas e as medidas. */
export interface ChatConversationTurn {
  role: 'USER' | 'ASSISTANT'
  text: string
  targets: { agent: string; cycle: number | null }[]
  tools: { name: string; arguments: string; output: string | null; failed: boolean; error: string | null }[]
  stats: { totalMs: number; promptTokens: number; answerTokens: number; lastPrompt: number; lastAnswer: number } | null
  failed: boolean
}

export interface ChatConversationOut {
  id: string
  title: string
  updatedAt: number
  turns: ChatConversationTurn[]
}

/** O que o Mind API mandou ao modelo, no evento `mind.context` que abre a resposta. */
export interface ChatGptSentContext {
  conversationId: string
  agents: string[]
  instructions: string
  parts: { label: string; kind: 'harness' | 'state' | 'history' | 'question'; chars: number }[]
  historyMessages: number
}

/** Erros da OpenAI que pedem uma explicação ao usuário, não uma nova tentativa. */
const KNOWN_ERRORS: Record<string, MessageKey> = {
  not_connected: 'errors.notConnected',
  subscription_sharing_user_not_eligible: 'errors.notEligible',
  subscription_sharing_usage_limit_exceeded: 'errors.limit',
  subscription_sharing_usage_unavailable: 'errors.usageUnavailable',
  subscription_sharing_unsupported_capability: 'errors.unsupported',
}

/** Página de uso do ChatGPT, onde o usuário vê e ajusta os limites (guia de UI do Sign in with ChatGPT: developers.openai.com/siwc/ui-ux-guidelines). */
export const CHATGPT_USAGE_URL = 'https://chatgpt.com/settings/usage'
export const USAGE_LIMIT_CODE = 'subscription_sharing_usage_limit_exceeded'

/** Falha de uma chamada ao ChatGPT, com o código da OpenAI para a tela decidir o que oferecer. */
export class ChatGptError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
  }
}

/** O que o Mind gastou do plano, como o Mind API informa. Não é o percentual do plano. */
export interface ChatGptUsageTotals {
  input: number
  output: number
  requests: number
}
export interface ChatGptUsage {
  since: string
  today: ChatGptUsageTotals
  total: ChatGptUsageTotals
}

function explain(code: string | undefined, message: string | undefined, status: number): string {
  const known = code ? KNOWN_ERRORS[code] : undefined
  return known ? t(known) : (message ?? t('errors.http', { status }))
}

const base = API_CONTEXT.replace(/\/$/, '')

/** Cliente das rotas do ChatGPT no Mind API: os tokens ficam no servidor e a resposta chega por SSE. */
export const chatGptService = {
  async status(): Promise<ChatGptStatus | null> {
    return (await httpClient.get<ChatGptStatus>('ai/chatgpt/status')).data
  },

  async usage(): Promise<ChatGptUsage | null> {
    return (await httpClient.get<ChatGptUsage>('ai/chatgpt/usage')).data
  },

  async connect(): Promise<{ opened: boolean; authorizationUrl: string | null } | null> {
    return (await httpClient.post<{ opened: boolean; authorizationUrl: string | null }>('ai/chatgpt/connect', { uiOrigin: window.location.origin })).data
  },

  async disconnect(): Promise<ChatGptStatus | null> {
    return (await httpClient.post<ChatGptStatus>('ai/chatgpt/disconnect', {})).data
  },

  /** Desiste do login que espera o navegador; o Mind API descarta as tentativas pendentes. */
  async cancel(): Promise<ChatGptStatus | null> {
    return (await httpClient.post<ChatGptStatus>('ai/chatgpt/cancel', {})).data
  },

  async conversations(): Promise<ChatConversationsOut> {
    return (await httpClient.get<ChatConversationsOut>('ai/chatgpt/conversations')).data ?? { conversations: [], limit: 0 }
  },

  async conversation(id: string): Promise<ChatConversationOut> {
    return (await httpClient.get<ChatConversationOut>(`ai/chatgpt/conversations/${encodeURIComponent(id)}`)).data as ChatConversationOut
  },

  async deleteConversation(id: string): Promise<void> {
    await httpClient.delete(`ai/chatgpt/conversations/${encodeURIComponent(id)}`)
  },

  /** Perguntas sugeridas pelo modelo sobre o sistema (sem `agent`) ou sobre um agente; `refresh` pede novas. */
  async suggestions(model: string, agent: string | null, language: string, refresh = false): Promise<string[]> {
    const res = await httpClient.get<{ questions: string[] }>('ai/chatgpt/suggestions', {
      query: { model, agent: agent ?? undefined, language, refresh: refresh ? 'true' : undefined },
    })
    return (res.data?.questions ?? []).map((question) => question.replace(/`/g, ''))
  },

  async models(): Promise<ChatGptModel[]> {
    return (await httpClient.get<{ models: ChatGptModel[] }>('ai/chatgpt/models')).data?.models ?? []
  },

  /** Resposta com streaming: recebe primeiro o contexto enviado, chama `onToken` a cada trecho e só termina com sucesso no `response.completed`. */
  async respond(
    body: ChatGptQuestion,
    onToken: (text: string) => void,
    onContext: (context: ChatGptSentContext) => void,
    onTool: (call: ChatGptToolCall) => void,
    onToolDone: (done: ChatGptToolDone) => void,
    onTitle: (title: { conversationId: string; title: string }) => void,
    signal?: AbortSignal,
  ): Promise<ChatStats> {
    const started = performance.now()
    const res = await fetch(`${base}/ai/chatgpt/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok || !res.body) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
      throw new ChatGptError(explain(payload.error, payload.message, res.status), payload.error)
    }
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let stats: ChatStats | null = null
    const handle = (event: string, data: string) => {
      if (event === 'mind.context') {
        onContext(JSON.parse(data) as ChatGptSentContext)
        return
      }
      if (event === 'mind.tool') {
        onTool(JSON.parse(data) as ChatGptToolCall)
        return
      }
      if (event === 'mind.title') {
        onTitle(JSON.parse(data) as { conversationId: string; title: string })
        return
      }
      if (event === 'mind.tool.done') {
        onToolDone(JSON.parse(data) as ChatGptToolDone)
        return
      }
      const json = JSON.parse(data) as {
        delta?: string
        response?: { usage?: { input_tokens?: number; output_tokens?: number }; error?: { code?: string; message?: string }; incomplete_details?: { reason?: string } }
        error?: { code?: string; message?: string }
        code?: string
        message?: string
      }
      if (event === 'response.output_text.delta' && json.delta) onToken(json.delta)
      else if (event === 'response.completed') {
        const previous: ChatStats | null = stats
        stats = {
          totalMs: Math.round(performance.now() - started),
          evalCount: (previous?.evalCount ?? 0) + (json.response?.usage?.output_tokens ?? 0),
          promptEvalCount: (previous?.promptEvalCount ?? 0) + (json.response?.usage?.input_tokens ?? 0),
          lastPromptCount: json.response?.usage?.input_tokens ?? 0,
          lastEvalCount: json.response?.usage?.output_tokens ?? 0,
        }
      } else if (event === 'response.failed') {
        const e = json.response?.error
        throw new ChatGptError(explain(e?.code, e?.message, 200), e?.code)
      } else if (event === 'response.incomplete') {
        throw new Error(t('errors.incomplete', { reason: json.response?.incomplete_details?.reason ?? t('errors.noReason') }))
      } else if (event === 'error') {
        throw new ChatGptError(explain(json.error?.code ?? json.code, json.error?.message ?? json.message, 200), json.error?.code ?? json.code)
      }
    }
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
      let end: number
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, end)
        buffer = buffer.slice(end + 2)
        let event = 'message'
        const data: string[] = []
        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) event = line.slice(6).trim()
          else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
        }
        if (data.length) handle(event, data.join('\n'))
      }
    }
    if (!stats) throw new Error('A resposta terminou sem o evento response.completed.')
    return stats
  },
}
