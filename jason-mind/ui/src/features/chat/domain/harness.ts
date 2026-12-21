/**
 * Harness do chat: os arquivos `.md` de `harness/` viram a mensagem `system`, na ordem do nome. Entram sempre inteiros
 * (papel e princípios, formato do estado, referência do Jason e exemplos de estilo): a janela dos modelos do ChatGPT
 * comporta tudo, então não há seleção por palavra-chave. Editar um `.md` muda o comportamento do chat sem mexer em código.
 */

const FILES = import.meta.glob('../harness/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface HarnessPart {
  label: string
  text: string
}

export interface HarnessResult {
  system: string
  /** Cada parte do `system`, na ordem em que entrou, para medir o contexto. */
  parts: HarnessPart[]
}

/** O prompt fixo (arquivos do harness, em ordem) seguido do estado mental enviado. */
export function buildSystemMessage(stateDocument: string): HarnessResult {
  const parts: HarnessPart[] = Object.keys(FILES)
    .sort()
    .map((key) => ({ label: key.split('/').pop()!, text: FILES[key]!.trim() }))
    .filter((part) => part.text)
  return { system: [...parts.map((part) => part.text), stateDocument].filter(Boolean).join('\n\n---\n\n'), parts }
}
