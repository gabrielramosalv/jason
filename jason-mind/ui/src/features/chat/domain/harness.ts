/**
 * Harness do chat: os arquivos `.md` de `harness/` viram a mensagem `system`. Os arquivos que ensinam o papel,
 * as regras de resposta, o formato do estado e os exemplos entram sempre; o glossário é cortado em seções (`## `)
 * e cada uma só entra quando a pergunta, o histórico ou o próprio estado tocam no tema (`<!-- when: ... -->`),
 * para gastar contexto só com o que ajuda. Editar um `.md` muda o comportamento do chat sem mexer em código.
 */

const FILES = import.meta.glob('../harness/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface GlossarySection {
  title: string
  keywords: string[]
  body: string
}

const WHEN = /<!--\s*when:\s*([^>]*?)\s*-->/i

/** Divide um arquivo de glossário nas seções `## Título`, lendo as palavras-chave do comentário `when`. */
export function parseGlossary(markdown: string): GlossarySection[] {
  const parts = markdown.split(/^## /m).slice(1)
  return parts.map((part) => {
    const [titleLine = '', ...rest] = part.split('\n')
    const text = rest.join('\n')
    const when = WHEN.exec(text)
    return {
      title: titleLine.trim(),
      keywords: when ? when[1]!.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean) : [],
      body: text.replace(WHEN, '').trim(),
    }
  })
}

/** Sinais que o estado dá sobre quais seções do glossário valem a pena, além do texto da conversa. */
function stateSignals(stateDocument: string): string {
  const signals: string[] = []
  if (stateDocument.includes('↻ repetido') || stateDocument.includes('Última falha')) signals.push('falha laço')
  if (/WAITING|SUSPENDED/.test(stateDocument)) signals.push('espera')
  if (/### Ditas por outro agente/.test(stateDocument)) signals.push('mensagem')
  return signals.join(' ')
}

export function selectGlossary(sections: GlossarySection[], conversation: string, stateDocument: string): GlossarySection[] {
  const haystack = `${conversation}\n${stateSignals(stateDocument)}`.toLowerCase()
  return sections.filter((s) => s.keywords.includes('*') || s.keywords.some((k) => haystack.includes(k)))
}

function file(suffix: string): string {
  const key = Object.keys(FILES).find((k) => k.endsWith(suffix))
  return key ? FILES[key]!.trim() : ''
}

export interface HarnessPart {
  label: string
  text: string
}

export interface HarnessResult {
  system: string
  /** Seções do glossário que entraram, para a pessoa ver o que o modelo recebeu. */
  glossary: string[]
  /** Cada parte do `system`, na ordem em que entrou, para medir o contexto. */
  parts: HarnessPart[]
}

export function buildSystemMessage(stateDocument: string, conversation: string): HarnessResult {
  const picked = selectGlossary(parseGlossary(file('04-glossary.md')), conversation, stateDocument)
  const glossary = picked.length ? `# Glossário\n\n${picked.map((section) => `## ${section.title}\n${section.body}`).join('\n\n')}` : ''
  const pickedRef = selectGlossary(parseGlossary(file('06-jason-reference.md')), conversation, stateDocument)
  const reference = pickedRef.length ? `# Referência do Jason\n\n${pickedRef.map((section) => `## ${section.title}\n${section.body}`).join('\n\n')}` : ''
  const parts: HarnessPart[] = [
    { label: '01-persona.md', text: file('01-persona.md') },
    { label: '02-answer-rules.md', text: file('02-answer-rules.md') },
    { label: '03-state-format.md', text: file('03-state-format.md') },
    { label: picked.length ? `04-glossary.md (${picked.map((section) => section.title).join(', ')})` : '04-glossary.md', text: glossary },
    { label: pickedRef.length ? `06-jason-reference.md (${pickedRef.map((section) => section.title).join(', ')})` : '06-jason-reference.md', text: reference },
    { label: '05-examples.md', text: file('05-examples.md') },
  ].filter((part) => part.text)
  return { system: [...parts.map((part) => part.text), stateDocument].filter(Boolean).join('\n\n---\n\n'), glossary: [...picked, ...pickedRef].map((section) => section.title), parts }
}
