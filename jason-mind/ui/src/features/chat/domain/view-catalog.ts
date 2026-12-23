import type { IconName } from '@/shared/ui/icons'

/**
 * As funcionalidades da interface (o nome e a linha de cada uma estão em `view.<id>` e `view.<id>.line` das mensagens) que o modelo pode sugerir com `mind://view/<id>`.
 * Lista fechada e só de navegação e abertura: nenhuma escreve, poda ou altera configuração.
 */
export interface ViewEntry {
  id: string
  icon: IconName
}

export const VIEWS: ViewEntry[] = [
  { id: 'agents-map', icon: 'agents' },
  { id: 'timeline', icon: 'timeline-on' },
  { id: 'source', icon: 'panel-code' },
  { id: 'intentions', icon: 'panel-intentions' },
  { id: 'events', icon: 'panel-events' },
  { id: 'beliefs', icon: 'chip-belief' },
  { id: 'reasoning', icon: 'reasoning' },
  { id: 'console', icon: 'console' },
  { id: 'messages', icon: 'panel-messages' },
  { id: 'system-chat', icon: 'all-messages' },
  { id: 'search', icon: 'search-cycles' },
  { id: 'relevant-cycles', icon: 'relevant-cycles' },
  { id: 'usage', icon: 'info' },
  { id: 'legend', icon: 'legend-belief' },
  { id: 'tutorial', icon: 'chosen' },
]

export const VIEW_BY_ID = new Map(VIEWS.map((v) => [v.id, v]))
