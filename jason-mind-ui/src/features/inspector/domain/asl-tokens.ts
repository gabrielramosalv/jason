/**
 * Colorização de AgentSpeak (`.asl`) para o painel de código. As categorias e a ordem de prioridade seguem a gramática
 * TextMate da extensão code-mas2j (https://github.com/TimKam/code-mas2j, `asl.tmLanguage.json`, GPL-3.0): comentário
 * de linha e de bloco, `if`/`while`/`for`, `div`/`mod`/`not`, `:` `<-` e o ponto final, texto, rótulo `@label`, gatilho
 * de crença (`+belief`), outros gatilhos e objetivos (`-x`, `+!g`, `+?t`, `!g`, `!!g`, `?t`), ação interna (`.print`,
 * `lib.acao`), átomos e variáveis. As regras são reescritas aqui em JavaScript e as cores vêm do esquema padrão do VS Code.
 */
export type TokenKind =
  | 'comment'
  | 'string'
  | 'control'
  | 'operator'
  | 'keyword'
  | 'label'
  | 'belief'
  | 'function'
  | 'action'
  | 'type'
  | 'variable'
  | 'plain'

export interface Token {
  text: string
  kind: TokenKind
}

/** Cada regra do repositório da gramática, na ordem dela: vence o casamento que começa mais cedo e, empatando, o primeiro da lista. */
const RULES: { kind: TokenKind; re: RegExp }[] = [
  { kind: 'control', re: /\b(?:if|while|for)\b/g },
  { kind: 'operator', re: /\b(?:div|mod|not)\b/g },
  { kind: 'keyword', re: /:|<-|\.$/g },
  // os de baixo exigem começo de linha ou espaço antes: o espaço fica fora do token
  { kind: 'label', re: /(?<=^|\s)@\w+\b/g },
  { kind: 'belief', re: /(?<=^|\s)\+~?[a-z]\w*\b/g },
  { kind: 'function', re: /(?<=^|\s)(?:-~?[a-z]\w*|\+!~?[a-z]\w*|\+\?~?[a-z]\w*|-!~?[a-z]\w*|-\?~?[a-z]\w*|!~?[a-z]\w*|!~?!?[a-z]\w*|\?~?[a-z]\w*)\b/g },
  { kind: 'action', re: /(?<=^|\s)(?:[a-z]\w*)?\.\w+\b/g },
  { kind: 'type', re: /\b[a-z]\w*\b/g },
  { kind: 'variable', re: /\b[A-Z]\w*\b/g },
]

/** O estado entre linhas: dentro de um comentário de bloco. */
export interface TokenizerState {
  inBlock: boolean
}

function push(out: Token[], text: string, kind: TokenKind) {
  if (!text) return
  const last = out[out.length - 1]
  if (last && last.kind === kind) last.text += text
  else out.push({ text, kind })
}

/** Colore uma linha; `state` leva o comentário de bloco aberto para a linha seguinte. */
export function tokenizeLine(line: string, state: TokenizerState): Token[] {
  const out: Token[] = []
  let i = 0
  while (i < line.length) {
    if (state.inBlock) {
      const end = line.indexOf('*/', i)
      if (end < 0) {
        push(out, line.slice(i), 'comment')
        return out
      }
      push(out, line.slice(i, end + 2), 'comment')
      i = end + 2
      state.inBlock = false
      continue
    }
    // o que começa mais cedo: comentário de linha, de bloco ou texto, ou uma das regras
    let best: { at: number; len: number; kind: TokenKind } | null = null
    const consider = (at: number, len: number, kind: TokenKind) => {
      if (at < 0 || len <= 0) return
      if (!best || at < best.at) best = { at, len, kind }
    }
    const lineComment = line.indexOf('//', i)
    if (lineComment >= 0) consider(lineComment, line.length - lineComment, 'comment')
    const blockStart = line.indexOf('/*', i)
    if (blockStart >= 0) consider(blockStart, 2, 'comment')
    const quote = line.indexOf('"', i)
    if (quote >= 0) {
      let end = quote + 1
      while (end < line.length && line[end] !== '"') end += line[end] === '\\' ? 2 : 1
      consider(quote, Math.min(line.length, end + 1) - quote, 'string')
    }
    for (const rule of RULES) {
      rule.re.lastIndex = i
      const m = rule.re.exec(line)
      if (m) consider(m.index, m[0].length, rule.kind)
    }
    const found = best as { at: number; len: number; kind: TokenKind } | null
    if (!found) {
      push(out, line.slice(i), 'plain')
      break
    }
    push(out, line.slice(i, found.at), 'plain')
    const text = line.slice(found.at, found.at + found.len)
    if (found.kind === 'comment' && text === '/*') {
      state.inBlock = true
      push(out, text, 'comment')
    } else push(out, text, found.kind)
    i = found.at + found.len
  }
  return out
}

/** Colore o arquivo inteiro, linha a linha, com o comentário de bloco atravessando linhas. */
export function tokenizeLines(lines: readonly string[]): Token[][] {
  const state: TokenizerState = { inBlock: false }
  return lines.map((line) => tokenizeLine(line, state))
}

/** As cores do esquema padrão do VS Code (Dark+ e Light+), no tema atual: ficam em `tokens.css`. */
export const TOKEN_COLOR: Record<TokenKind, string> = {
  comment: 'var(--hl-comment)',
  string: 'var(--hl-string)',
  control: 'var(--hl-control)',
  operator: 'var(--hl-operator)',
  keyword: 'var(--hl-keyword)',
  label: 'var(--hl-number)',
  belief: 'var(--hl-constant)',
  function: 'var(--hl-function)',
  action: 'var(--hl-variable)',
  type: 'var(--hl-type)',
  variable: 'var(--hl-variable)',
  plain: 'inherit',
}
