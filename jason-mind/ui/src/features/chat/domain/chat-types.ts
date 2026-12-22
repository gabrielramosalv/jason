/** Tipos do chat: a mensagem enviada ao modelo, as medidas de uma resposta e um modelo da lista. */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatStats {
  totalMs: number
  evalCount: number
  promptEvalCount: number
  /** Tokens da última rodada (o último response.completed), que é o que ocupa a janela; os de cima somam todas as rodadas. */
  lastPromptCount: number
  lastEvalCount: number
}

export interface ChatModel {
  name: string
  /** Nome para exibir, quando difere do identificador. */
  label?: string
  /** Janela de contexto em tokens que a OpenAI informou; nulo quando não veio. */
  contextWindow?: number | null
}
