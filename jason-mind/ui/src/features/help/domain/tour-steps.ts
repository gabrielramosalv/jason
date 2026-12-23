import { t, type MessageKey } from '@/shared/i18n'

/** Capítulos do tutorial. Cada passo aponta para um elemento da UI real; os marcados como `essential` formam o tour curto. */
export type TourAction =
  | 'view:agents'
  | 'view:cycle'
  | 'view:timeline'
  | 'agent:open'
  | 'search:open'
  | 'legend:open'
  | `show:${string}`
  | `tab:${string}`
  | `settings:${string}`
  | `click:${string}`

export interface TourStep {
  readonly title: string
  readonly text: string
  /** Seletor CSS do que se destaca; vários seletores separados por vírgula destacam a união. */
  target: string
  /** Destaca só o primeiro elemento que casa, e não a união. */
  first?: boolean
  ensure: TourAction[]
  side: 'top' | 'bottom' | 'left' | 'right' | 'center'
  essential?: boolean
}

export interface TourChapter {
  key: string
  readonly title: string
  readonly blurb: string
  steps: TourStep[]
}

const label = (key: MessageKey) => `[aria-label="${t(key)}"]`
const lifeButton = () => `button[title="${t('inspector.lifecycleOf', { kind: 'belief' })}"]`
const ALL_AGENTS = () => `section${label('allAgents.label')}`
const OPEN_AGENT: TourAction[] = ['agent:open', 'view:cycle']

function step(chapter: string, id: string, rest: Omit<TourStep, 'title' | 'text' | 'target'> & { target: () => string }, args: () => Record<string, string> = () => ({})): TourStep {
  const { target, ...others } = rest
  return {
    get title() { return t(`tour.${chapter}.${id}.title` as MessageKey) },
    get text() { return t(`tour.${chapter}.${id}.text` as MessageKey, args()) },
    get target() { return target() },
    ...others,
  }
}

function chapter(key: string, steps: TourStep[]): TourChapter {
  return {
    key,
    get title() { return t(`tour.${key}.title` as MessageKey) },
    get blurb() { return t(`tour.${key}.blurb` as MessageKey) },
    steps,
  }
}

export const TOUR_CHAPTERS: TourChapter[] = [
  chapter('agents', [
    step('agents', 'map', { target: () => ALL_AGENTS(), ensure: ['view:agents'], side: 'center', essential: true }),
    step('agents', 'play', { target: () => [label('allAgents.first'), label('allAgents.previous'), label('allAgents.pause'), label('allAgents.next'), label('allAgents.last')].join(', '), ensure: ['view:agents'], side: 'bottom' }),
    step('agents', 'speed', { target: () => label('allAgents.speed'), ensure: ['view:agents'], side: 'bottom' }),
    step('agents', 'shown', { target: () => label('allAgents.shown'), ensure: ['view:agents'], side: 'top' }),
    step('agents', 'zoom', { target: () => label('allAgents.zoom'), ensure: ['view:agents'], side: 'top' }),
    step('agents', 'console', { target: () => `${label('panel.consoleAll')}, ${label('panel.activity')}`, ensure: ['view:agents'], side: 'left' }),
  ]),
  chapter('agent', [
    step('agent', 'open', { target: () => `aside${label('agents.title')}`, ensure: OPEN_AGENT, side: 'right', essential: true }),
    step('agent', 'cycles', { target: () => '[data-tour="cycles"]', ensure: OPEN_AGENT, side: 'bottom', essential: true }),
    step('agent', 'live', { target: () => '[data-tour="live"]', ensure: OPEN_AGENT, side: 'bottom' }),
    step('agent', 'panels', { target: () => `aside${label('panel.sidebar')}`, ensure: OPEN_AGENT, side: 'left' }),
    step('agent', 'code', { target: () => '[data-k="code"]', ensure: [...OPEN_AGENT, 'show:code'], side: 'right', essential: true }),
    step('agent', 'vars', { target: () => [label('inspector.showVars'), label('inspector.hideVars'), label('inspector.minimizeVars')].join(', '), ensure: [...OPEN_AGENT, 'show:code'], side: 'right' }),
    step('agent', 'intentions', { target: () => '[data-k="int"]', ensure: [...OPEN_AGENT, 'show:int'], side: 'bottom' }),
    step('agent', 'beliefs', { target: () => '[data-k="bel"]', ensure: [...OPEN_AGENT, 'show:bel'], side: 'left', essential: true }),
    step('agent', 'reasoning', { target: () => '[data-k="reason"]', ensure: [...OPEN_AGENT, 'show:reason', 'tab:reason'], side: 'top', essential: true }),
    step('agent', 'stepByStep', { target: () => '[data-k="reason"]', ensure: [...OPEN_AGENT, 'show:reason', 'tab:reason'], side: 'top' }),
    step('agent', 'consoleOne', { target: () => '[data-k="console"]', ensure: [...OPEN_AGENT, 'show:console', 'tab:console'], side: 'top' }),
  ]),
  chapter('lifecycle', [
    step('lifecycle', 'entity', { target: () => `[data-k="bel"] ${lifeButton()}`, first: true, ensure: [...OPEN_AGENT, 'show:bel'], side: 'left' }),
    step('lifecycle', 'why', { target: () => `[role="dialog"]${label('lifeWindow.title')}`, ensure: [...OPEN_AGENT, 'show:bel', `click:[data-k="bel"] ${lifeButton()}`], side: 'right', essential: true }),
    step('lifecycle', 'lineOptions', { target: () => '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right' }),
    step('lifecycle', 'lineSearch', { target: () => '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right' }),
    step('lifecycle', 'lineWatch', { target: () => '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right', essential: true }, () => ({ action: t('inspector.watchLine') })),
  ]),
  chapter('chat', [
    step('chat', 'ask', { target: () => '[data-k="chat"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left', essential: true }),
    step('chat', 'suggested', { target: () => label('chat.suggested'), ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' }),
    step('chat', 'model', { target: () => `${label('chat.model')}, ${label('chat.context')}`, ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' }),
    step('chat', 'float', { target: () => label('chat.float'), ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' }),
    step('chat', 'account', { target: () => label('chat.settings'), ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' }),
  ]),
  chapter('messages', [
    step('messages', 'messages', { target: () => '[data-k="msgs"]', ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'top' }),
    step('messages', 'system', { target: () => label('messages.systemChat'), ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'bottom', essential: true }),
    step('messages', 'other', { target: () => `[data-k="msgs"] button[title^="${t('cycles.goTo')}"]`, first: true, ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'left' }),
  ]),
  chapter('timeline', [
    step('timeline', 'view', { target: () => '[data-tour="view-toggle"]', ensure: OPEN_AGENT, side: 'right' }),
    step('timeline', 'row', { target: () => '.mi-tlcell[aria-pressed="true"]', first: true, ensure: ['view:timeline'], side: 'top' }),
    step('timeline', 'search', { target: () => '[role="search"]', ensure: ['view:timeline', 'search:open'], side: 'right' }),
    step('timeline', 'relevant', { target: () => label('nav.showRelevant'), ensure: ['view:timeline'], side: 'right' }),
  ]),
  chapter('settings', [
    step('settings', 'appearance', { target: () => '.mi-settings', ensure: [...OPEN_AGENT, 'settings:appearance'], side: 'right' }),
    step('settings', 'history', { target: () => '.mi-settings', ensure: [...OPEN_AGENT, 'settings:history'], side: 'right' }),
    step('settings', 'chatgpt', { target: () => '.mi-settings', ensure: [...OPEN_AGENT, 'settings:chatgpt'], side: 'right' }),
    step('settings', 'memory', { target: () => `[role="dialog"]${label('header.usage')}`, ensure: [...OPEN_AGENT, 'click:[data-tour="usage"]'], side: 'left' }),
    step('settings', 'feedback', { target: () => `${label('nav.navigation')} button${label('nav.feedback')}`, ensure: OPEN_AGENT, side: 'right', essential: true }),
    step('settings', 'legend', { target: () => `[role="dialog"]${label('header.legend')}`, ensure: [...OPEN_AGENT, 'legend:open'], side: 'right' }),
    step('settings', 'help', { target: () => '[data-tour="help"]', ensure: OPEN_AGENT, side: 'bottom', essential: true }),
  ]),
]

export const ESSENTIAL_KEY = 'essential'

/** O tour curto: os passos marcados, na ordem dos capítulos. */
export const essentialSteps = (): TourStep[] => TOUR_CHAPTERS.flatMap((c) => c.steps.filter((s) => s.essential))

/** Capítulo a mostrar: o tour curto ou um capítulo pelo nome. */
export function chapterOf(key: string): { title: string; steps: TourStep[] } {
  if (key === ESSENTIAL_KEY) return { title: t('tour.essential'), steps: essentialSteps() }
  const chapter = TOUR_CHAPTERS.find((c) => c.key === key) ?? TOUR_CHAPTERS[0]!
  return { title: chapter.title, steps: chapter.steps }
}
