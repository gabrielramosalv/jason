/**
 * Envio do feedback para o app da Web do Google (jason-mind/feedback/Code.gs), que grava na planilha. É a única
 * chamada do Mind para fora, e só acontece quando a pessoa clica em Enviar.
 */
const ENDPOINT =
  import.meta.env.VITE_FEEDBACK_URL ||
  'https://script.google.com/macros/s/AKfycbxbXxGYwPAvgfpg54Xdst6gdoK4VDrhkMO0TjAfwqJgPhPQHY7hevuTvzElIJTMVgYXHw/exec'

export interface FeedbackPayload {
  id: string
  code: string
  version: string
  features: { key: string; label: string; ease: number; usefulness: number; comment: string }[]
  sus: (number | null)[]
}

/** Falha (lança) se a planilha não confirmar que gravou. A data é posta por quem recebe. */
export async function sendFeedback(payload: FeedbackPayload): Promise<void> {
  // corpo como texto simples: o Apps Script não responde à consulta prévia (preflight) do navegador
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  })
  const result = (await response.json()) as { ok?: boolean; error?: string }
  if (!result.ok) throw new Error(result.error ?? 'envio recusado')
}
