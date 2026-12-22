import { TOKEN_COLOR, tokenizeLines } from '@/features/inspector/domain/asl-tokens'

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const ASL_LANGUAGES = new Set(['asl', 'agentspeak', 'jason', 'mas2j'])
const JSON_TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g

const span = (color: string, text: string) => `<span style="color:${color}">${escapeHtml(text)}</span>`

function aslHtml(lines: string[]): string {
  return tokenizeLines(lines)
    .map((tokens) => tokens.map((t) => (t.kind === 'plain' ? escapeHtml(t.text) : span(TOKEN_COLOR[t.kind], t.text))).join(''))
    .join('\n')
}

function jsonHtml(source: string): string {
  let out = ''
  let last = 0
  for (const m of source.matchAll(JSON_TOKEN)) {
    const at = m.index ?? 0
    out += escapeHtml(source.slice(last, at))
    if (m[1] !== undefined) out += span(m[2] ? 'var(--hl-variable)' : 'var(--hl-string)', m[1]) + (m[2] ? span('var(--hl-operator)', m[2]) : '')
    else if (m[3] !== undefined) out += span('var(--hl-number)', m[3])
    else if (m[4] !== undefined) out += span('var(--hl-keyword)', m[4])
    else out += span('var(--hl-operator)', m[5]!)
    last = at + m[0].length
  }
  return out + escapeHtml(source.slice(last))
}

/** O HTML de um bloco de código cercado: AgentSpeak e JSON ganham destaque com as cores do Source; as outras linguagens ficam sem cor. */
export function highlightCode(language: string, lines: string[]): string {
  const lang = language.toLowerCase()
  if (ASL_LANGUAGES.has(lang)) return aslHtml(lines)
  if (lang === 'json') return jsonHtml(lines.join('\n'))
  return escapeHtml(lines.join('\n'))
}
