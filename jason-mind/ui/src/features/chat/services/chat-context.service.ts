import { httpClient } from '@/shared/api'
import type { ApiResponse } from '@/shared/api'

export interface ChatContextLayer {
  name: string
  items: number
  omitted: number
  chars: number
}

export interface ChatContextResponse {
  agent: string
  cycle: number | null
  clamped: boolean
  sequenceEnd: number | null
  /** Markdown em português, no formato Mind State v2, montado pelo Mind API. */
  text: string
  layers: ChatContextLayer[]
}

export const chatContextService = {
  /** O contexto de um agente num ciclo (omitido = o mais novo), montado no servidor. */
  find: (agent: string, cycle: number | null): Promise<ApiResponse<ChatContextResponse>> =>
    httpClient.get<ChatContextResponse>(`agents/${encodeURIComponent(agent)}/chat-context`, { query: { cycle, layers: 'now,why' } }),
}
