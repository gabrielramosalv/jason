/** Descreve em linguagem legível uma consulta do modelo ao Mind API: ferramenta, agente, ciclo e termo buscado. */

type Args = Record<string, unknown>

function parse(raw: string): Args {
  try {
    const value = JSON.parse(raw) as unknown
    return value && typeof value === 'object' ? (value as Args) : {}
  } catch {
    return {}
  }
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null)
const num = (v: unknown) => (typeof v === 'number' ? v : null)
const cycleOf = (a: Args) => (num(a.cycle) === null ? 'latest cycle' : `cycle ${num(a.cycle)}`)
const range = (a: Args) => (num(a.from) !== null || num(a.to) !== null ? ` (cycles ${num(a.from) ?? '…'}–${num(a.to) ?? '…'})` : '')

/** O objeto da consulta, como "state of alice at cycle 12"; serve a "Querying …" e à linha do bloco de consultas. */
export function toolSubject(name: string, rawArguments: string): string {
  const a = parse(rawArguments)
  const agent = str(a.agent) ?? 'the agent'
  switch (name) {
    case 'list_agents': return 'the list of agents'
    case 'get_agent_state': return `state of ${agent} at ${cycleOf(a)}`
    case 'list_cycles': return `cycles of ${agent}${range(a)}`
    case 'get_cycle_reasoning': return `reasoning of ${agent} at ${cycleOf(a)}`
    case 'search_history': return `history of ${agent} for “${str(a.text) ?? '…'}”${range(a)}`
    case 'get_entity_lifecycle': return `lifecycle of ${str(a.id) ?? 'an entity'} in ${agent}`
    case 'get_plans': return `plans of ${agent}`
    case 'get_source': return `source code of ${agent}`
    case 'get_messages': return str(a.agent) ? `messages involving ${str(a.agent)}` : 'messages of all agents'
    case 'get_console': return str(a.agent) ? `console of ${str(a.agent)}` : 'console of all agents'
    default: return name
  }
}

/** Os parâmetros que o modelo passou à consulta, como pares nome/valor para mostrar na linha expandida. */
export function toolParams(rawArguments: string): [string, string][] {
  return Object.entries(parse(rawArguments)).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)])
}
