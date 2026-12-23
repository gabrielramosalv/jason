/**
 * Referências ao código-fonte de um agente nas respostas do chat: arquivo e linhas (`leader.asl:55-58`, "leader.asl lines 55–58")
 * e trechos de código que existem no fonte (`.count(bid(Gold,_,_),3)`). Cada uma vira um chip só, que abre o Source code naquelas linhas.
 */
export interface SourceFileLike {
  path: string
  content: string
}

export interface SourceHit {
  agent: string
  file: string
  from: number
  to: number
}

export interface SourceHint {
  file: string | null
  from: number | null
  to: number | null
}

export type SourceLookup = (code: string, hint: SourceHint) => SourceHit | null

export const SOURCE_FILE = /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,62}\.asl$/

const MIN_SNIPPET = 5
const MAX_HITS = 24

export const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path

export const formatRange = (from: number, to: number) => (to > from ? `${from}–${to}` : `${from}`)

/** O rótulo do chip: `leader.asl:55–58`; sem arquivo, `lines 63–67`. */
export function sourceLabel(file: string | null, from: number | null, to: number | null): string {
  if (from == null) return file ?? ''
  const range = formatRange(from, to ?? from)
  return file ? `${file}:${range}` : `${(to ?? from) > from ? 'lines' : 'line'} ${range}`
}

interface Flat {
  text: string
  lineAt: number[]
}

const flats = new WeakMap<SourceFileLike, Flat>()

/** O arquivo sem espaços e quebras, com a linha de cada caractere, para achar um trecho que o modelo escreveu com outra indentação. */
function flatten(file: SourceFileLike): Flat {
  const known = flats.get(file)
  if (known) return known
  const lineAt: number[] = []
  let text = ''
  let line = 1
  for (const ch of file.content) {
    if (ch === '\n') line++
    else if (!/\s/.test(ch)) {
      text += ch
      lineAt.push(line)
    }
  }
  const flat = { text, lineAt }
  flats.set(file, flat)
  return flat
}

/** Todos os lugares do arquivo em que o trecho aparece, ignorando espaços. */
export function findInFile(file: SourceFileLike, code: string): { from: number; to: number }[] {
  const needle = code.replace(/\s+/g, '')
  if (needle.length < MIN_SNIPPET) return []
  const { text, lineAt } = flatten(file)
  const out: { from: number; to: number }[] = []
  for (let at = text.indexOf(needle); at >= 0 && out.length < MAX_HITS; at = text.indexOf(needle, at + 1)) out.push({ from: lineAt[at]!, to: lineAt[at + needle.length - 1]! })
  return out
}

/**
 * O trecho no fonte dos agentes da resposta, na ordem deles. Um mesmo trecho em agentes que compartilham o arquivo conta uma vez.
 * Em mais de um lugar, vale o que está no arquivo e nas linhas que a resposta já citou; sem isso, o primeiro.
 */
export function lookupSnippet(sources: ReadonlyMap<string, readonly SourceFileLike[]>, agents: readonly string[], code: string, hint: SourceHint): SourceHit | null {
  const seen = new Set<string>()
  const hits: SourceHit[] = []
  for (const agent of agents) {
    for (const file of sources.get(agent) ?? []) {
      const name = baseName(file.path)
      for (const at of findInFile(file, code)) {
        const key = `${name}:${at.from}-${at.to}:${file.content.length}`
        if (seen.has(key)) continue
        seen.add(key)
        hits.push({ agent, file: name, ...at })
      }
    }
  }
  if (!hits.length) return null
  const inHint = (h: SourceHit) => (!hint.file || h.file === hint.file) && (hint.from == null || (h.from >= hint.from && h.to <= (hint.to ?? hint.from)))
  return hits.find(inHint) ?? hits.find((h) => !hint.file || h.file === hint.file) ?? hits[0]!
}
