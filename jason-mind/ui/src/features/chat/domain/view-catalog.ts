import type { IconName } from '@/shared/ui/icons'

/**
 * As funcionalidades da interface que o modelo pode sugerir com `mind://view/<id>`.
 * Lista fechada e só de navegação e abertura: nenhuma escreve, poda ou altera configuração.
 */
export interface ViewEntry {
  id: string
  name: string
  icon: IconName
  /** Uma linha do que abre, mostrada no cartão. */
  line: string
}

export const VIEWS: ViewEntry[] = [
  { id: 'agents-map', name: 'Agents view', icon: 'agents', line: 'All the agents on one map, live or replayed.' },
  { id: 'timeline', name: 'Timeline view', icon: 'timeline-on', line: 'Many cycles of the agent side by side.' },
  { id: 'source', name: 'Source code', icon: 'panel-code', line: 'The program with the lines running in the cycle.' },
  { id: 'intentions', name: 'Intentions', icon: 'panel-intentions', line: 'The intentions of the agent in the cycle.' },
  { id: 'events', name: 'Events', icon: 'panel-events', line: 'The events of the agent in the cycle.' },
  { id: 'beliefs', name: 'Beliefs', icon: 'chip-belief', line: 'The belief base, with the messages received.' },
  { id: 'reasoning', name: 'Reasoning', icon: 'reasoning', line: 'The phases and steps of the cycle, with the plans tried.' },
  { id: 'console', name: 'Console', icon: 'console', line: 'What the agent printed.' },
  { id: 'messages', name: 'Messages', icon: 'panel-messages', line: 'The conversations of the agent.' },
  { id: 'system-chat', name: 'System chat', icon: 'all-messages', line: 'All the messages between all the agents.' },
  { id: 'search', name: 'Search cycles', icon: 'search-cycles', line: 'Find the cycles that contain a text.' },
  { id: 'relevant-cycles', name: 'Only relevant cycles', icon: 'relevant-cycles', line: 'Skip the cycles where nothing happened.' },
  { id: 'usage', name: 'Memory and delay', icon: 'info', line: 'Memory of each agent and the delay of capture.' },
  { id: 'legend', name: 'Legend', icon: 'legend-belief', line: 'What the colors, chips and icons mean.' },
  { id: 'tutorial', name: 'Tutorial', icon: 'chosen', line: 'A guided tour of the interface.' },
]

export const VIEW_BY_ID = new Map(VIEWS.map((v) => [v.id, v]))
