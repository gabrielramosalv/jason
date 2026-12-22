/**
 * Referências que o modelo escreve nas respostas, no esquema próprio `mind://`:
 * `mind://<agente>/cycle/<n>` leva ao ciclo no Reasoning e `mind://<agente>/entity/<id>` abre o Life cycle da entidade.
 * A saída do modelo não é confiável: só este formato exato vira link, e qualquer outro esquema continua texto.
 */
export type MindLink =
  | { kind: 'cycle'; agent: string; cycle: number }
  | { kind: 'entity'; agent: string; id: string; type: string }

/** O tipo da entidade pelo prefixo do id público do Mind API (`b12` é uma crença). */
const ENTITY_TYPES: Record<string, string> = { b: 'belief', i: 'intention', e: 'event', m: 'message', a: 'action', im: 'intendedMeans', p: 'plan', t: 'timer' }

const PATTERN = /^mind:\/\/([A-Za-z0-9_.-]{1,64})\/(?:cycle\/(\d{1,9})|entity\/((?:im|[a-z])\d{1,12}))$/

export function parseMindLink(href: string): MindLink | null {
  const match = PATTERN.exec(href)
  if (!match) return null
  const agent = match[1]!
  if (match[2] !== undefined) return { kind: 'cycle', agent, cycle: Number(match[2]) }
  const id = match[3]!
  const type = ENTITY_TYPES[/^[a-z]+/.exec(id)![0]]
  return type ? { kind: 'entity', agent, id, type } : null
}
