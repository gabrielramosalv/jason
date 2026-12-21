/** Cliente mínimo da API do Ollama (`/api/tags` e `/api/chat` com streaming NDJSON), chamado direto do navegador. */

export interface OllamaModel {
  name: string
  /** Nome para exibir, quando difere do identificador. */
  label?: string
  capabilities?: string[]
  contextLength?: number
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatStats {
  totalMs: number
  evalCount: number
  promptEvalCount: number
}

const trim = (url: string) => url.replace(/\/+$/, '')

export const ollamaService = {
  async models(baseUrl: string, signal?: AbortSignal): Promise<OllamaModel[]> {
    const res = await fetch(`${trim(baseUrl)}/api/tags`, { signal })
    if (!res.ok) throw new Error(`Ollama respondeu ${res.status}`)
    const data = (await res.json()) as { models?: { name: string; capabilities?: string[]; details?: { context_length?: number } }[] }
    return (data.models ?? []).map((m) => ({ name: m.name, capabilities: m.capabilities, contextLength: m.details?.context_length }))
  },

  /** Conversa com streaming: chama `onToken` a cada pedaço e devolve as estatísticas ao fim. */
  async chat(
    baseUrl: string,
    body: { model: string; messages: ChatMessage[]; numCtx: number; temperature: number },
    onToken: (text: string) => void,
    signal?: AbortSignal,
  ): Promise<ChatStats> {
    const res = await fetch(`${trim(baseUrl)}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: body.model, messages: body.messages, stream: true, options: { num_ctx: body.numCtx, temperature: body.temperature } }),
      signal,
    })
    if (!res.ok || !res.body) throw new Error(`Ollama respondeu ${res.status}`)
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let stats: ChatStats = { totalMs: 0, evalCount: 0, promptEvalCount: 0 }
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim()
        buffer = buffer.slice(nl + 1)
        if (!line) continue
        const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string; done?: boolean; total_duration?: number; eval_count?: number; prompt_eval_count?: number }
        if (chunk.error) throw new Error(chunk.error)
        if (chunk.message?.content) onToken(chunk.message.content)
        if (chunk.done) stats = { totalMs: Math.round((chunk.total_duration ?? 0) / 1e6), evalCount: chunk.eval_count ?? 0, promptEvalCount: chunk.prompt_eval_count ?? 0 }
      }
    }
    return stats
  },
}
