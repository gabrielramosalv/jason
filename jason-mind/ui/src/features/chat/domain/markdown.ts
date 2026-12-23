import { highlightCode } from './code-highlight'
import { SOURCE_FILE, formatRange, sourceLabel } from './source-ref'
import type { SourceHint, SourceLookup } from './source-ref'
import { parseMindLink } from './mind-link'
import { locale, t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import { ICONS } from '@/shared/ui/icons'
import { VIEW_BY_ID } from './view-catalog'

/**
 * O ponto onde a interface monta o próprio chip da entidade (EntityChip), com o rótulo real buscado no Mind API.
 * O texto dentro dele é só o que aparece enquanto o chip não monta, ou se a entidade não existe mais.
 */
function entitySlot(agent: string, id: string, type: string, text: string): string {
  return `<span class="mi-ent-slot" data-ent-agent="${agent}" data-ent-id="${id}" data-ent-type="${type}">${text}</span>`
}

/** O id cru e a palavra de tipo que o modelo escreve junto ao link de uma entidade (`message m233 [chip]`, `(m290 [chip])`): o chip já mostra os dois. */
const ENTITY_NOISE = /(\()?(?:\b(belief|intention|event|message|action|plan)\s+)?(?:\b((?:im|[a-z])\d{1,12})\s+)?(\[[^\]\n]+\]\(mind:\/\/[A-Za-z0-9_.-]+\/entity\/((?:im|[a-z])\d{1,12})\))(?:\s*\(\s*((?:im|[a-z])\d{1,12})\s*\))?(\))?/gi

/** O modelo escreve o nome da entidade e depois o link com o mesmo nome (`the time(2000) belief [time(2000)](…)`): fica só o link. */
function dropRepeatedName(text: string): string {
  const link = /\[([^\]\n]+)\]\(mind:\/\/[A-Za-z0-9_.-]+\/entity\/(?:im|[a-z])\d{1,12}\)/g
  let out = ''
  let last = 0
  for (const m of text.matchAll(link)) {
    const name = m[1]!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const head = text.slice(last, m.index).replace(new RegExp(`(?:the\\s+)?${name}\\s+(?:(?:belief|intention|event|message|action|plan)\\s+)?$`, 'i'), '')
    out += head + m[0]
    last = m.index! + m[0].length
  }
  return out + text.slice(last)
}

/** O cartão de uma funcionalidade da interface (`mind://view/<id>`): ícone, nome e uma linha do que abre. O texto vem do catálogo, nunca do modelo. */
function viewCard(href: string, view: string): string {
  const entry = VIEW_BY_ID.get(view)!
  const icon = ICONS[entry.icon]
  const svg = `<svg width="${icon.width}" height="${icon.width}" viewBox="${icon.viewBox}" fill="none" aria-hidden="true">${icon.body}</svg>`
  return `<a class="mi-view-card" role="link" tabindex="0" data-mind="${href}" title="${t('chat.open', { name: t(`view.${entry.id}` as MessageKey) })}">${svg}<span class="mi-view-text"><span class="mi-view-name">${t(`view.${entry.id}` as MessageKey)}</span><span class="mi-view-line">${t(`view.${entry.id}.line` as MessageKey)}</span></span></a>`
}

/** Os agentes que existem no sistema: só um nome desses vira chip de agente na resposta. */
let knownAgents = new Set<string>()
let agentPattern: RegExp | null = null
let sourceLookup: SourceLookup | null = null
let planOwner: ((label: string) => string | null) | null = null
let paragraphSource: SourceHint = { file: null, from: null, to: null }

/** O fonte dos agentes da resposta, para reconhecer trechos de código que existem nele; `key` muda quando o fonte carregado muda. */
export interface SourceContext {
  key: string
  lookup: SourceLookup
  plan: (label: string) => string | null
}

const LINES_TAIL = '[ \\t]*(?:\\(|,[ \\t]*)?\\b(?:lines?|ll?\\.)[ \\t]+(\\d{1,6})(?:[ \\t]*[-–—][ \\t]*(\\d{1,6}))?\\)?'
const CODE_REF = new RegExp(`\\u0000(\\d+)\\u0000(?::(\\d{1,6})(?:[-–](\\d{1,6}))?|${LINES_TAIL})?`, 'g')
const BARE_REF = new RegExp(`(?<![\\w./\\u0000\\u0001-])([A-Za-z0-9_-][A-Za-z0-9_.-]{0,62}\\.asl)(?![\\w-])(?::(\\d{1,6})(?:[-–](\\d{1,6}))?|${LINES_TAIL})?`, 'g')
const BARE_LINES = /(?<![\w.])\b(?:lines?|ll?\.)[ \t]+(\d{1,6})(?:[ \t]*[-–—][ \t]*(\d{1,6}))?(?![\w])/gi

/** O chip único das citações do código-fonte: neutro, com o arquivo e as linhas, e o agente quando a resposta o disse. */
function sourceChip(label: string, file: string | null, from: number | null, to: number | null, agent: string | null): string {
  const where = file ? (from == null ? file : `${file}:${formatRange(from, to ?? from)}`) : from == null ? '' : t('chat.line', { range: formatRange(from, to ?? from) })
  const attrs = `${file ? ` data-source-file="${file}"` : ''}${from == null ? '' : ` data-from="${from}" data-to="${to ?? from}"`}${agent ? ` data-agent="${agent}"` : ''}`
  return `<span class="mi-src-slot" data-source="1"${attrs} data-title="${t('chat.openSource', { where: where || t('chat.theSourceCode') })}">${label}</span>`
}

/** O plano citado pelo rótulo interno (`p__1`): a interface o mostra pelo chip de plano do agente que o tem. */
function planSlot(label: string, agent: string): string {
  return `<span class="mi-plan-slot" data-plan="${label}" data-agent="${agent}">${label}</span>`
}

const PLAN_LABEL = /^p__\d{1,6}$/


/** Guarda o arquivo e as linhas citados como contexto do restante do parágrafo e devolve o chip. */
function cite(links: string[], file: string | null, a: string | undefined, b: string | undefined, agent: string | null = null): string {
  const first = a === undefined ? null : Number(a)
  const second = b === undefined ? first : Number(b)
  const valid = first !== null && first >= 1 && second !== null
  const from = valid ? Math.min(first, second) : null
  const to = valid ? Math.max(first, second) : null
  paragraphSource = { file: file ?? paragraphSource.file, from, to }
  return `\u0001${links.push(sourceChip(sourceLabel(file ?? paragraphSource.file, from, to), file ?? paragraphSource.file, from, to, agent)) - 1}\u0001`
}

function planSpan(code: string): string | null {
  const owner = PLAN_LABEL.test(code) ? planOwner?.(code) ?? null : null
  return owner ? planSlot(code, owner) : null
}

/** O trecho de código que existe no fonte de um agente da resposta; gatilhos, objetivos e crenças ficam com a cor do conceito. */
function sourceSnippet(code: string): string | null {
  if (!sourceLookup || /^[+-]?[!?]/.test(code) || /^[+-][a-z]\w*(\(|$)/.test(code)) return null
  const hit = sourceLookup(code.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&'), paragraphSource)
  return hit ? sourceChip(code, hit.file, hit.from, hit.to, hit.agent) : null
}

function agentSlot(name: string): string {
  return `<span class="mi-agent-slot" data-agent-name="${name}">${name}</span>`
}

/** Markdown mínimo e seguro para as respostas do chat: negrito, itálico, código em linha, listas, títulos e tabelas. O texto é escapado antes. */
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(raw: string): string {
  const codes: string[] = []
  let s = escapeHtml(raw).replace(/`([^`\n]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`)
  /** As referências `mind://` saem do texto antes do negrito e do itálico, para o `_` de um nome de agente não virar itálico. */
  /** Imagem não é carregada: a saída do modelo não é confiável e uma URL remota levaria dados; fica só o texto alternativo. */
  s = s.replace(/!\[([^\]\n]*)\]\(([^)\n]*)\)/g, (_, alt: string) => alt)
  s = s.replace(ENTITY_NOISE, (whole, open: string | undefined, typeWord: string | undefined, preId: string | undefined, link: string, id: string, postId: string | undefined, close: string | undefined) => {
    const type = parseMindLink(link.slice(link.indexOf('(') + 1, -1))
    if (type?.kind !== 'entity') return whole
    const dropPre = preId === id
    const dropType = typeWord !== undefined && (dropPre || preId === undefined) && typeWord.toLowerCase() === type.type.toLowerCase()
    const dropPost = postId === id
    const bare = open !== undefined && close !== undefined && (dropPre || preId === undefined)
    const before = bare ? '' : `${open ?? ''}${dropType ? '' : (typeWord !== undefined ? `${typeWord} ` : '')}`
    const middle = dropPre || preId === undefined ? '' : `${preId} `
    const after = dropPost ? '' : (postId !== undefined ? ` (${postId})` : '')
    return `${before}${bare && !dropType && typeWord !== undefined ? `${typeWord} ` : ''}${middle}${link}${after}${bare ? '' : (close ?? '')}`
  })
  s = dropRepeatedName(s)
  const links: string[] = []
  s = s.replace(/\[([^\]\n]+)\]\((mind:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => {
    const target = parseMindLink(u)
    if (!target) return t
    if (target.kind === 'view') return `\u0001${links.push(viewCard(u, target.view)) - 1}\u0001`
    if (target.kind === 'source') return `\u0001${links.push(sourceChip(sourceLabel(target.file, target.from, target.to), target.file, target.from, target.to, target.agent)) - 1}\u0001`
    if (target.kind === 'entity') return `\u0001${links.push(entitySlot(target.agent, target.id, target.type, t)) - 1}\u0001`
    return `\u0001${links.push(`<span class="mi-cycle-slot" data-mind="${u}" data-ent-agent="${target.agent}" data-cycle="${target.cycle}">${t}</span>`) - 1}\u0001`
  })
  s = s.replace(CODE_REF, (whole, index: string, a: string | undefined, b: string | undefined, c: string | undefined, d: string | undefined) => {
    const file = /^([A-Za-z0-9_.-]{1,64}\.asl)(?::(\d{1,6})(?:[-–](\d{1,6}))?)?$/.exec(codes[Number(index)]!)
    if (!file || !SOURCE_FILE.test(file[1]!)) return whole
    return cite(links, file[1]!, a ?? c ?? file[2], b ?? d ?? file[3])
  })
  s = s.replace(BARE_REF, (_, file: string, a: string | undefined, b: string | undefined, c: string | undefined, d: string | undefined) => cite(links, file, a ?? c, b ?? d))
  s = s.replace(BARE_LINES, (whole, a: string, b: string | undefined) => (paragraphSource.file ? cite(links, null, a, b) : whole))
  s = s.replace(/(?<![\w\u0000\u0001])p__\d{1,6}(?!\w)/g, (label) => {
    const owner = planOwner?.(label) ?? null
    return owner ? `\u0001${links.push(planSlot(label, owner)) - 1}\u0001` : label
  })
  s = s.replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g, (_, a: string, b: string) => `<strong>${a ?? b}</strong>`)
  s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\*)/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?![_\w])/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => `\u0001${links.push(`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`) - 1}\u0001`)
  if (agentPattern) s = s.replace(agentPattern, (name: string) => `\u0001${links.push(agentSlot(name)) - 1}\u0001`)
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i: string) => links[Number(i)]!)
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => (knownAgents.has(codes[Number(i)]!) ? agentSlot(codes[Number(i)]!) : (planSpan(codes[Number(i)]!) ?? sourceSnippet(codes[Number(i)]!) ?? codeSpan(codes[Number(i)]!))))
}

/** O código em linha que é um gatilho, objetivo ou ação do AgentSpeak vira um chip com a cor da entidade. */
function codeSpan(code: string): string {
  const kind = /^[+-]?!!?[a-z]/.test(code) ? 'goal' : /^[+-]?\?[a-z]/.test(code) ? 'test' : /^[+-][a-z]\w*(\(|$)/.test(code) ? 'belief' : /^(?:[a-z]\w*)?\.[a-z]\w*/.test(code) ? 'action' : ''
  return kind ? `<code class="mi-chip mi-chip-${kind}">${code}</code>` : `<code>${code}</code>`
}

/** Células de uma linha de tabela `| a | b |`. */
function cells(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
}
const isSeparator = (line: string | undefined) => !!line && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line) && line.includes('|')

function renderTable(header: string, separator: string, rows: string[]): string {
  const align = cells(separator).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : 'left'))
  const cell = (tag: 'th' | 'td', text: string, i: number) => `<${tag} style="text-align:${align[i] ?? 'left'}">${inline(text)}</${tag}>`
  const head = cells(header).map((c, i) => cell('th', c, i)).join('')
  const body = rows.map((r) => `<tr>${cells(r).map((c, i) => cell('td', c, i)).join('')}</tr>`).join('')
  return `<div class="mi-table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`
}

/** A largura da indentação de uma linha, com a tabulação valendo quatro espaços. */
const indentOf = (line: string) => (/^[ \t]*/.exec(line)![0]).replace(/\t/g, '    ').length

const RENDERED_MAX = 256
const rendered = new Map<string, string>()

/** Quebra o texto nos pontos em que o Markdown recomeça: linha em branco fora de bloco de código, depois da qual vem uma linha que não é de lista nem recuada. */
function chunks(text: string): string[] {
  const out: string[] = []
  const lines = text.split('\n')
  let start = 0
  let fenced = false
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i]!)) fenced = !fenced
    if (fenced || lines[i]!.trim() || i + 1 >= lines.length) continue
    const next = lines[i + 1]!
    if (!next.trim() || /^\s/.test(next) || /^\s*(?:[-*+]|\d+[.)])\s/.test(next) || /^\s*>/.test(next)) continue
    out.push(lines.slice(start, i + 1).join('\n'))
    start = i + 1
  }
  out.push(lines.slice(start).join('\n'))
  return out
}

/** Renderiza por trecho e guarda o HTML de cada um: no stream só o último trecho, o que ainda cresce, é reprocessado. */
export function renderMarkdown(text: string, agents: string[] = [], sources: SourceContext | null = null): string {
  const names = agents.filter((n) => /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(n))
  knownAgents = new Set(names)
  agentPattern = names.length ? new RegExp(`(?<![\\w.-])(?:${[...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w-])`, 'g') : null
  sourceLookup = sources?.lookup ?? null
  planOwner = sources?.plan ?? null
  const scope = `${locale.value}\u0002${names.join(',')}\u0002${sources?.key ?? ''}\u0002`
  return chunks(text).map((chunk) => {
    const key = scope + chunk
    const hit = rendered.get(key)
    if (hit !== undefined) return hit
    const html = renderUncached(chunk)
    if (rendered.size >= RENDERED_MAX) rendered.delete(rendered.keys().next().value as string)
    rendered.set(key, html)
    return html
  }).join('')
}

function renderUncached(text: string): string {
  paragraphSource = { file: null, from: null, to: null }
  const out: string[] = []
  /** As listas abertas, da mais externa para a mais interna; o `<li>` de cada uma continua aberto até o próximo item ou o fim. */
  const stack: { kind: 'ul' | 'ol'; indent: number }[] = []
  let inCode = false
  let language = ''
  let code: string[] = []
  /** Houve linha em branco desde a última linha de lista: ela só encerra a lista se a próxima linha não for da lista. */
  let blank = false
  const closeLevel = () => {
    const level = stack.pop()!
    out.push(`</li></${level.kind}>`)
  }
  const close = () => {
    while (stack.length) closeLevel()
    blank = false
  }
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const fence = /^\s*```\s*([\w+-]*)/.exec(line)
    if (fence) {
      close()
      if (inCode) out.push(codeBlock(language, code))
      else {
        language = fence[1]!
        code = []
      }
      inCode = !inCode
      continue
    }
    if (inCode) {
      code.push(line)
      continue
    }
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      close()
      out.push('<hr>')
      continue
    }
    if (/^\s*>/.test(line)) {
      close()
      const quoted: string[] = []
      let j = i
      while (j < lines.length && /^\s*>/.test(lines[j]!)) quoted.push(lines[j++]!.replace(/^\s*> ?/, ''))
      i = j - 1
      out.push(quote(quoted))
      continue
    }
    if (line.includes('|') && isSeparator(lines[i + 1])) {
      close()
      const rows: string[] = []
      let j = i + 2
      while (j < lines.length && lines[j]!.includes('|') && lines[j]!.trim()) rows.push(lines[j++]!)
      out.push(renderTable(line, lines[i + 1]!, rows))
      i = j - 1
      continue
    }
    if (!line.trim()) {
      if (stack.length) blank = true
      continue
    }
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
    const number = /^\s*(\d+)[.)]\s+(.*)$/.exec(line)
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line)
    const indent = indentOf(line)
    if (bullet || number) {
      const kind = bullet ? 'ul' : 'ol'
      blank = false
      // sai dos níveis mais fundos que este item
      while (stack.length && stack[stack.length - 1]!.indent > indent) closeLevel()
      const top = stack[stack.length - 1]
      if (top && top.indent === indent && top.kind === kind) {
        out.push('</li><li>')
      } else if (top && top.indent === indent) {
        // mesmo recuo, outro tipo de lista: fecha a atual e abre a outra
        closeLevel()
        stack.push({ kind, indent })
        out.push(number && number[1] !== '1' ? `<${kind} start="${Number(number[1])}"><li>` : `<${kind}><li>`)
      } else {
        // mais fundo que a lista aberta (ou nenhuma lista): abre uma lista aninhada dentro do item atual
        stack.push({ kind, indent })
        out.push(number && number[1] !== '1' ? `<${kind} start="${Number(number[1])}"><li>` : `<${kind}><li>`)
      }
      out.push(inline(bullet ? bullet[1]! : number![2]!))
    } else if (stack.length && (indent > 0)) {
      // linha de continuação recuada: faz parte do item aberto
      blank = false
      out.push(`<br>${inline(line.trim())}`)
    } else if (heading) {
      close()
      const level = /^\s*(#{1,6})/.exec(line)![1]!.length
      out.push(`<div class="mi-h mi-h${level}" role="heading" aria-level="${level}">${inline(heading[1]!)}</div>`)
    } else {
      close()
      out.push(`<p>${inline(line)}</p>`)
    }
  }
  close()
  if (inCode) out.push(codeBlock(language, code))
  return out.join('')
}

const CALLOUTS: Record<string, MessageKey> = { NOTE: 'callout.note', TIP: 'callout.tip', IMPORTANT: 'callout.important', WARNING: 'callout.warning', CAUTION: 'callout.caution' }

/** Citação; quando a primeira linha é `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` ou `[!CAUTION]`, vira um aviso com título. */
function quote(lines: string[]): string {
  const marker = /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*$/i.exec(lines[0] ?? '')
  if (!marker) return `<blockquote>${renderUncached(lines.join('\n'))}</blockquote>`
  const kind = marker[1]!.toUpperCase()
  return `<div class="mi-callout mi-callout-${kind.toLowerCase()}"><div class="mi-callout-title">${t(CALLOUTS[kind]!)}</div>${renderUncached(lines.slice(1).join('\n'))}</div>`
}

/** Bloco de código com o nome da linguagem e o botão de copiar; o texto a copiar é o do próprio `<pre>`. */
function codeBlock(language: string, lines: string[]): string {
  const label = language ? escapeHtml(language) : 'text'
  return `<div class="mi-code-block"><div class="mi-code-head"><span>${label}</span><button type="button" class="mi-code-copy" data-copy>${t('chat.copy')}</button></div><pre><code>${highlightCode(language, lines)}</code></pre></div>`
}
