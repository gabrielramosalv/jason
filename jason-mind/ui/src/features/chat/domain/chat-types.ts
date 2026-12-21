/** Tipos do chat: a mensagem enviada ao modelo, as medidas de uma resposta e um modelo da lista. */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatStats {
  totalMs: number
  evalCount: number
  promptEvalCount: number
}

export interface ChatModel {
  name: string
  /** Nome para exibir, quando difere do identificador. */
  label?: string
}
