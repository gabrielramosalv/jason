import { t } from '@/shared/i18n'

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
const cycleOf = (a: Args) => (num(a.cycle) === null ? t('tool.latestCycle') : t('tool.cycle', { cycle: num(a.cycle)! }))
const range = (a: Args) => (num(a.from) !== null || num(a.to) !== null ? t('tool.range', { from: num(a.from) ?? '…', to: num(a.to) ?? '…' }) : '')

/** O objeto da consulta, como "state of alice at cycle 12"; serve a "Querying …" e à linha do bloco de consultas. */
export function toolSubject(name: string, rawArguments: string): string {
  const a = parse(rawArguments)
  const agent = str(a.agent) ?? t('tool.theAgent')
  switch (name) {
    case 'list_agents': return t('tool.agentList')
    case 'get_agent_state': return t('tool.state', { agent, cycle: cycleOf(a) })
    case 'list_cycles': return t('tool.cycles', { agent, range: range(a) })
    case 'get_cycle_reasoning': return t('tool.reasoning', { agent, cycle: cycleOf(a) })
    case 'search_history': return t('tool.history', { agent, text: str(a.text) ?? '…', range: range(a) })
    case 'get_entity_lifecycle': return t('tool.lifecycle', { id: str(a.id) ?? t('tool.anEntity'), agent })
    case 'get_plans': return t('tool.plans', { agent })
    case 'get_source': return t('tool.source', { agent })
    case 'get_messages': return str(a.agent) ? t('tool.messagesOf', { agent: str(a.agent)! }) : t('tool.messagesAll')
    case 'get_console': return str(a.agent) ? t('tool.consoleOf', { agent: str(a.agent)! }) : t('tool.consoleAll')
    default: return name
  }
}

/** Os parâmetros que o modelo passou à consulta, como pares nome/valor para mostrar na linha expandida. */
export function toolParams(rawArguments: string): [string, string][] {
  return Object.entries(parse(rawArguments)).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)])
}
