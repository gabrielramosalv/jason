/**
 * Referências que o modelo escreve nas respostas, no esquema próprio `mind://`:
 * `mind://<agente>/cycle/<n>` leva ao ciclo no Reasoning e `mind://<agente>/entity/<id>` abre o Life cycle da entidade.
 * A saída do modelo não é confiável: só este formato exato vira link, e qualquer outro esquema continua texto.
 */
import { VIEW_BY_ID } from './view-catalog'

export type MindLink =
  | { kind: 'cycle'; agent: string; cycle: number }
  | { kind: 'entity'; agent: string; id: string; type: string }
  | { kind: 'view'; view: string; agent: string | null; cycle: number | null }
  | { kind: 'source'; agent: string; file: string; from: number; to: number }

/** O tipo da entidade pelo prefixo do id público do Mind API (`b12` é uma crença). */
const ENTITY_TYPES: Record<string, string> = { b: 'belief', i: 'intention', e: 'event', m: 'message', a: 'action', im: 'intendedMeans', p: 'plan', t: 'timer' }

const PATTERN = /^mind:\/\/([A-Za-z0-9_.-]{1,64})\/(?:cycle\/(\d{1,9})|entity\/((?:im|[a-z])\d{1,12}))$/

/** `mind://view/<id>` abre uma funcionalidade da lista fechada, com agente e ciclo opcionais (`?agent=bob&cycle=42`). */
const VIEW_PATTERN = /^mind:\/\/view\/([a-z-]{1,24})(?:\?agent=([A-Za-z0-9_.-]{1,64})(?:&cycle=(\d{1,9}))?)?$/

/** `mind://<agente>/source/<arquivo>.asl:<linha>[-<linha>]` abre o código do agente naquelas linhas. */
const SOURCE_PATTERN = /^mind:\/\/([A-Za-z0-9_.-]{1,64})\/source\/([A-Za-z0-9_-][A-Za-z0-9_.-]{0,62}\.asl):(\d{1,6})(?:-(\d{1,6}))?$/

export function parseMindLink(href: string): MindLink | null {
  const source = SOURCE_PATTERN.exec(href)
  if (source) {
    const from = Number(source[3])
    const to = source[4] === undefined ? from : Number(source[4])
    return from >= 1 && to >= from ? { kind: 'source', agent: source[1]!, file: source[2]!, from, to } : null
  }
  const view = VIEW_PATTERN.exec(href)
  if (view) return VIEW_BY_ID.has(view[1]!) ? { kind: 'view', view: view[1]!, agent: view[2] ?? null, cycle: view[3] === undefined ? null : Number(view[3]) } : null
  const match = PATTERN.exec(href)
  if (!match) return null
  const agent = match[1]!
  if (match[2] !== undefined) return { kind: 'cycle', agent, cycle: Number(match[2]) }
  const id = match[3]!
  const type = ENTITY_TYPES[/^[a-z]+/.exec(id)![0]]
  return type ? { kind: 'entity', agent, id, type } : null
}
