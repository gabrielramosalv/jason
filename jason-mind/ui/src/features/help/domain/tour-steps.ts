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
  title: string
  text: string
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
  title: string
  blurb: string
  steps: TourStep[]
}

const ALL_AGENTS = 'section[aria-label="All agents"]'
const OPEN_AGENT: TourAction[] = ['agent:open', 'view:cycle']

export const TOUR_CHAPTERS: TourChapter[] = [
  {
    key: 'agents',
    title: 'Agents view',
    blurb: 'All the agents on one map, live or replayed.',
    steps: [
      { title: 'All agents on one map', text: 'Each ball is an agent. The messages they exchange travel between them.', target: ALL_AGENTS, ensure: ['view:agents'], side: 'center', essential: true },
      { title: 'Play, pause and replay', text: 'Pause the replay and move step by step, or jump back to live. The agents keep running.', target: '[aria-label="First step"], [aria-label="Previous step"], [aria-label="Pause"], [aria-label="Next step"], [aria-label="Go to the last step (live)"]', ensure: ['view:agents'], side: 'bottom' },
      { title: 'Playback speed', text: 'Make the replay slower or faster.', target: '[aria-label="Playback speed"]', ensure: ['view:agents'], side: 'bottom' },
      { title: 'What the map shows', text: 'Hide or show messages, goals, percepts, beliefs, actions and log bubbles.', target: '[aria-label="Shown entities"]', ensure: ['view:agents'], side: 'top' },
      { title: 'Zoom', text: 'Zoom the map or fit all the agents on the screen.', target: '[aria-label="Zoom"]', ensure: ['view:agents'], side: 'top' },
      { title: 'Console and activity', text: 'Read what every agent printed, or follow what they all did.', target: '[aria-label="Console (all agents)"], [aria-label="Activity"]', ensure: ['view:agents'], side: 'left' },
    ],
  },
  {
    key: 'agent',
    title: 'Agent view and panels',
    blurb: 'One agent, one cycle at a time.',
    steps: [
      { title: 'Open an agent', text: 'Click an agent here to see its reasoning. Each one has its own cycles.', target: 'aside[aria-label="Agents"]', ensure: OPEN_AGENT, side: 'right', essential: true },
      { title: 'Move between cycles', text: 'Go to the previous or next cycle, or type a cycle number. The panels always show the chosen cycle.', target: '[data-tour="cycles"]', ensure: OPEN_AGENT, side: 'bottom', essential: true },
      { title: 'Back to live', text: 'Jump to the latest cycle and follow the agent as it runs.', target: '[data-tour="live"]', ensure: OPEN_AGENT, side: 'bottom' },
      { title: 'Show or hide panels', text: 'The bar on the right opens and closes each panel. Reset layout puts them back.', target: 'aside[aria-label="Sidebar"]', ensure: OPEN_AGENT, side: 'left' },
      { title: 'Source code', text: 'The agent program. The lines running in this cycle are marked.', target: '[data-k="code"]', ensure: [...OPEN_AGENT, 'show:code'], side: 'right', essential: true },
      { title: 'Variables', text: 'Open this to see the values of the variables of the running plan.', target: '[aria-label="Show variables"], [aria-label="Hide variables"], [aria-label="Minimize variables"]', ensure: [...OPEN_AGENT, 'show:code'], side: 'right' },
      { title: 'Intentions and events', text: 'What the agent is committed to do, and the events it is handling.', target: '[data-k="int"]', ensure: [...OPEN_AGENT, 'show:int'], side: 'bottom' },
      { title: 'Beliefs', text: 'What the agent holds true: its own notes, messages and the environment.', target: '[data-k="bel"]', ensure: [...OPEN_AGENT, 'show:bel'], side: 'left', essential: true },
      { title: 'Reasoning', text: 'The cycle as a graph: what it sensed, which plan it chose and what it did. Click a step to ask why.', target: '[data-k="reason"]', ensure: [...OPEN_AGENT, 'show:reason', 'tab:reason'], side: 'top', essential: true },
      { title: 'Step by Step', text: 'Press the right arrow with the Reasoning focused to replay the cycle one frame at a time.', target: '[data-k="reason"]', ensure: [...OPEN_AGENT, 'show:reason', 'tab:reason'], side: 'top' },
      { title: 'Console', text: 'What the agent printed, with the cycle of each line.', target: '[data-k="console"]', ensure: [...OPEN_AGENT, 'show:console', 'tab:console'], side: 'top' },
    ],
  },
  {
    key: 'lifecycle',
    title: 'Life cycle and watch points',
    blurb: 'Where an entity came from, and when a line runs.',
    steps: [
      { title: 'Life cycle of an entity', text: 'Every belief, intention, event or message has a life cycle. This button shows why it exists and what it caused.', target: '[data-k="bel"] button[title="Life cycle of this belief"]', first: true, ensure: [...OPEN_AGENT, 'show:bel'], side: 'left' },
      { title: 'Why does this exist?', text: 'The window shows when it was born, who created it and what happened to it, cycle by cycle.', target: '[role="dialog"][aria-label="Life cycle"]', ensure: [...OPEN_AGENT, 'show:bel', 'click:[data-k="bel"] button[title="Life cycle of this belief"]'], side: 'right', essential: true },
      { title: 'Options for a line', text: 'Hover a line of the source and open its menu.', target: '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right' },
      { title: 'Search from a line', text: 'The menu can search all cycles where the line ran.', target: '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right' },
      { title: 'Watch a line', text: 'Choose "Watch this line" and a notice appears whenever an agent reaches it. The notice leads to that cycle.', target: '[data-k="code"] .mi-linebtn', first: true, ensure: [...OPEN_AGENT, 'show:code'], side: 'right', essential: true },
    ],
  },
  {
    key: 'chat',
    title: 'Chat',
    blurb: 'Ask about an agent or the whole system.',
    steps: [
      { title: 'Ask about the system', text: 'The question goes with the state of the agent. Answers cite cycles and entities you can click.', target: '[data-k="chat"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left', essential: true },
      { title: 'Suggested questions', text: 'Questions written for this agent, or for the whole system when none is selected.', target: '[aria-label="Suggested questions"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' },
      { title: 'Model and context', text: 'Pick the model. The ring shows how much of its context window the question uses.', target: '[aria-label="Model"], [aria-label="Context window"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' },
      { title: 'Float the chat', text: 'Move the chat to its own window and place it anywhere.', target: '[aria-label="Float the chat"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' },
      { title: 'ChatGPT account', text: 'Sign in or out, and see how much of your plan the Mind used.', target: '[aria-label="ChatGPT settings"]', ensure: [...OPEN_AGENT, 'show:chat'], side: 'left' },
    ],
  },
  {
    key: 'messages',
    title: 'Messages and System chat',
    blurb: 'What the agents said to each other.',
    steps: [
      { title: 'Messages', text: 'The conversations of the selected agent, grouped by contact.', target: '[data-k="msgs"]', ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'top' },
      { title: 'System chat', text: 'All messages between all agents, in the order they were sent.', target: '[aria-label="System chat: all messages between all agents"]', ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'bottom', essential: true },
      { title: 'Go to the other agent', text: 'Open the cycle where a message was sent or received, even in another agent.', target: '[data-k="msgs"] button[title^="Go to cycle"]', first: true, ensure: [...OPEN_AGENT, 'show:msgs', 'tab:msgs'], side: 'left' },
    ],
  },
  {
    key: 'timeline',
    title: 'Timeline and search',
    blurb: 'See many cycles at once and find one.',
    steps: [
      { title: 'Timeline view', text: 'Switch to the timeline: the cycles of the agent side by side.', target: '[data-tour="view-toggle"]', ensure: OPEN_AGENT, side: 'right' },
      { title: 'Cycles in a row', text: 'The selected cycle is marked. Click another one to select it.', target: '.mi-tlcell[aria-pressed="true"]', first: true, ensure: ['view:timeline'], side: 'top' },
      { title: 'Search cycles', text: 'Find the cycles where an intention, belief, message or event appears.', target: '[role="search"]', ensure: ['view:timeline', 'search:open'], side: 'right' },
      { title: 'Only relevant cycles', text: 'Hide the cycles with no activity to move faster.', target: '[aria-label="Show only relevant cycles"]', ensure: ['view:timeline'], side: 'right' },
    ],
  },
  {
    key: 'settings',
    title: 'Settings and usage',
    blurb: 'Theme, history, memory and your account.',
    steps: [
      { title: 'Appearance', text: 'Light or dark theme, and the size of the text.', target: '.mi-settings', ensure: [...OPEN_AGENT, 'settings:appearance'], side: 'right' },
      { title: 'History', text: 'How much history the Mind keeps, with a memory budget.', target: '.mi-settings', ensure: [...OPEN_AGENT, 'settings:history'], side: 'right' },
      { title: 'ChatGPT and usage', text: 'Your account, and the tokens the Mind used today and in total.', target: '.mi-settings', ensure: [...OPEN_AGENT, 'settings:chatgpt'], side: 'right' },
      { title: 'Memory and delay', text: 'The ring shows the memory the Mind uses. Click it to see the memory of each agent and the delay of capturing a cycle.', target: '[role="dialog"][aria-label="Usage"]', ensure: [...OPEN_AGENT, 'click:[data-tour="usage"]'], side: 'left' },
      { title: 'Send feedback', text: 'Tell us what is missing or broken.', target: '[aria-label="Navigation"] button[aria-label="Feedback"]', ensure: OPEN_AGENT, side: 'right', essential: true },
      { title: 'Legend', text: 'What each color, chip and icon means: entities, reasoning phases and steps.', target: '[role="dialog"][aria-label="Legend"]', ensure: [...OPEN_AGENT, 'legend:open'], side: 'right' },
      { title: 'Help and Welcome', text: 'Reopen this tutorial, the legend or the welcome screen here.', target: '[data-tour="help"]', ensure: OPEN_AGENT, side: 'bottom', essential: true },
    ],
  },
]

export const ESSENTIAL_KEY = 'essential'

/** O tour curto: os passos marcados, na ordem dos capítulos. */
export const ESSENTIAL_STEPS: TourStep[] = TOUR_CHAPTERS.flatMap((c) => c.steps.filter((s) => s.essential))

/** Capítulo a mostrar: o tour curto ou um capítulo pelo nome. */
export function chapterOf(key: string): { title: string; steps: TourStep[] } {
  if (key === ESSENTIAL_KEY) return { title: 'Essential tour', steps: ESSENTIAL_STEPS }
  const chapter = TOUR_CHAPTERS.find((c) => c.key === key) ?? TOUR_CHAPTERS[0]!
  return { title: chapter.title, steps: chapter.steps }
}
