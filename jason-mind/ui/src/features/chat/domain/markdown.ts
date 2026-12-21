/** Markdown mínimo e seguro para as respostas do chat: negrito, itálico, código em linha, listas e títulos. O texto é escapado antes. */
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(raw: string): string {
  const codes: string[] = []
  let s = escapeHtml(raw).replace(/`([^`\n]+)`/g, (_, c: string) => `\u0000${codes.push(c) - 1}\u0000`)
  s = s.replace(/\*\*([^*\n]+?)\*\*|__([^_\n]+?)__/g, (_, a: string, b: string) => `<strong>${a ?? b}</strong>`)
  s = s.replace(/(^|[^*\w])\*([^*\s][^*\n]*?)\*(?!\*)/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/(^|[^_\w])_([^_\s][^_\n]*?)_(?![_\w])/g, (_, p: string, t: string) => `${p}<em>${t}</em>`)
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`)
  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => `<code>${codes[Number(i)]}</code>`)
}

export function renderMarkdown(text: string): string {
  const out: string[] = []
  let list: 'ul' | 'ol' | null = null
  let inCode = false
  const close = () => {
    if (list) out.push(`</${list}>`)
    list = null
  }
  for (const line of text.split('\n')) {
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
    const bullet = /^\s*[-*+]\s+(.*)$/.exec(line)
    const number = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(line)
    if (bullet || number) {
      const kind = bullet ? 'ul' : 'ol'
      if (list !== kind) {
        close()
        out.push(`<${kind}>`)
        list = kind
      }
      out.push(`<li>${inline((bullet ?? number)![1]!)}</li>`)
    } else if (heading) {
      close()
      out.push(`<p><strong>${inline(heading[1]!)}</strong></p>`)
    } else if (!line.trim()) {
      close()
    } else {
      close()
      out.push(`<p>${inline(line)}</p>`)
    }
  }
  close()
  if (inCode) out.push('</pre>')
  return out.join('')
}
