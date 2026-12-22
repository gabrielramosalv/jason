import { parseMindLink } from './mind-link'

/** Markdown mínimo e seguro para as respostas do chat: negrito, itálico, código em linha, listas, títulos e tabelas. O texto é escapado antes. */
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(raw: string): string {
  const codes: string[] = []
  let s = escapeHtml(raw).replace(/`([^`\n]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`)
  /** As referências `mind://` saem do texto antes do negrito e do itálico, para o `_` de um nome de agente não virar itálico. */
  const links: string[] = []
  s = s.replace(/\[([^\]\n]+)\]\((mind:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => {
    if (!parseMindLink(u)) return t
    return `\u0001${links.push(`<a class="mi-mind-link" role="link" tabindex="0" data-mind="${u}" title="Go there">${t}</a>`) - 1}\u0001`
  })
  s = s.replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g, (_, a: string, b: string) => `<strong>${a ?? b}</strong>`)
  s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\*)/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?![_\w])/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`)
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i: string) => links[Number(i)]!)
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${codes[Number(i)]}</code>`)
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

const RENDERED_MAX = 64
const rendered = new Map<string, string>()

/** Guarda os últimos textos renderizados: o chat chama `renderMarkdown` a cada render, e só o texto que cresce no stream muda. */
export function renderMarkdown(text: string): string {
  const hit = rendered.get(text)
  if (hit !== undefined) return hit
  const html = renderUncached(text)
  if (rendered.size >= RENDERED_MAX) rendered.delete(rendered.keys().next().value as string)
  rendered.set(text, html)
  return html
}

function renderUncached(text: string): string {
  const out: string[] = []
  /** As listas abertas, da mais externa para a mais interna; o `<li>` de cada uma continua aberto até o próximo item ou o fim. */
  const stack: { kind: 'ul' | 'ol'; indent: number }[] = []
  let inCode = false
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
    if (/^\s*```/.test(line)) {
      close()
      out.push(inCode ? '</pre>' : '<pre>')
      inCode = !inCode
      continue
    }
    if (inCode) {
      out.push(`${escapeHtml(line)}\n`)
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
      out.push(`<p><strong>${inline(heading[1]!)}</strong></p>`)
    } else {
      close()
      out.push(`<p>${inline(line)}</p>`)
    }
  }
  close()
  if (inCode) out.push('</pre>')
  return out.join('')
}
