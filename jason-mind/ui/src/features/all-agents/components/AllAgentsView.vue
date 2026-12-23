<script setup lang="ts">
import ChatActions from '@/features/chat/components/ChatActions.vue'
import ChatSideColumn from '@/features/chat/components/ChatSideColumn.vue'
import { nextTick, computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import type { StepChip } from '../domain/step-chip'
import AgentSwitcher from '@/features/agents/components/AgentSwitcher.vue'
import AgentWindows from './AgentWindows.vue'
import ConsoleActions from '@/features/console/components/ConsoleActions.vue'
import ConsolePanel from '@/features/console/components/ConsolePanel.vue'
import { useConsole } from '@/features/console/composables/useConsole'
import DockHost from '@/features/layout/components/DockHost.vue'
import { useAllAgentsDockStore } from '@/stores/all-agents-dock.store'
import { FLOATING_KEYS } from '@/features/layout/domain/dock-tree'
import type { PanelKey } from '@/features/layout/domain/dock-tree'
import MessagesActions from '@/features/messages/components/MessagesActions.vue'
import MessagesPanel from '@/features/messages/components/MessagesPanel.vue'
import ReasoningPanel from '@/features/reasoning/components/ReasoningPanel.vue'
import SourceActions from '@/features/inspector/components/SourceActions.vue'
import SourcePanel from '@/features/inspector/components/SourcePanel.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { PANELS, RAIL_ORDER } from '@/features/layout/domain/panels'
import ActivityRows from './ActivityRows.vue'
import { curvePath } from '../domain/curves'
import { ActivityBins, foldGoal, foldSubgoal } from '../domain/incremental'
import type { OpenGoal } from '../domain/incremental'
import type { Curve } from '../domain/curves'
import { activityService } from '../services/activity.service'
import type { Activity } from '../services/activity.service'
import { messagesService } from '@/features/messages/services/messages.service'
import { performativeColors } from '@/features/messages/domain/performative'
import type { MasMessage } from '@/features/messages/types/message.types'
import { agentColor, eyeColor, hash } from '@/shared/domain/agent-color'
import { usePolling } from '@/shared/composables/usePolling'
import { t } from '@/shared/i18n'
import { Button, Icon, IconButton, MenuItem } from '@/shared/ui'
import { CONCEPT_COLORS, CONCEPT_ICON, conceptOf } from '@/shared/domain/entities'
import { pairCounts, pairDistance } from '../domain/arrange'
import { gumPath, gumWidths } from '../domain/gum'
import { groupRepeated } from '../domain/step-chip'
import type { IconName } from '@/shared/ui/icons'
import { useLayoutStore } from '@/stores/layout.store'
import { useSessionStore } from '@/stores/session.store'

/** Módulo "All agents": os agentes como bolinhas e cada mensagem como uma bolinha menor que vai do remetente ao receptor. */
const RADIUS = 30
const GUM_INSET = RADIUS - 4
/** O rastro de uma mensagem tem sempre a mesma espessura; só a ligação varia com a conversa. */
const TRAIL = { end: 16, middle: 2 }
const FLIGHT = 1200
const GAP = 550
/** Quanto o rastro demora para alcançar a bolinha, e portanto para a ligação sumir. */
const TAIL = 700
/** Curvatura do arco, como fração da distância entre os agentes. */
const BEND = 0.14
/** Duração e força da onda de quem recebe. */
const WAVE = 700
const WAVE_OPACITY = 0.35
/** Tempo que os agentes levam para voltar às posições espontâneas antes de a conversa recomeçar. */
const HOMING = 1200
/** Acelera na saída e freia na chegada. */
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const unease = (u: number) => (u < 0.5 ? Math.cbrt(u / 4) : 1 - Math.cbrt(2 * (1 - u)) / 2)

const session = useSessionStore()
const layout = useLayoutStore()
const messages = shallowRef<MasMessage[]>([])

/** Ao vivo (padrão), cada mensagem é animada quando chega. O replay percorre a conversa como um vídeo. */
const mode = ref<'live' | 'replay'>('live')
const HISTORY = 3000
const ANIMATED_PER_POLL = 30
let loaded = false

usePolling(async () => {
  const res = await messagesService.list({ limit: 500 })
  if (!res.data) return
  const known = new Set(messages.value.map((m) => m.id))
  const fresh = res.data.messages.filter((m) => !known.has(m.id))
  const first = !loaded
  loaded = true
  if (!fresh.length) return
  const all = [...messages.value, ...fresh]
  messages.value = mode.value === 'live' ? all.slice(-HISTORY) : all
  if (mode.value !== 'live') return
  if (first) return
  const moving = fresh.slice(-ANIMATED_PER_POLL)
  const spacing = Math.min(GAP, 1000 / moving.length)
  moving.forEach((m, i) => starts.set(m.id, clock.value + i * spacing))
}, 1000)

const root = ref<HTMLElement | null>(null)
const size = ref({ w: 0, h: 0 })
/** Agente preso ao ponteiro, com a posição do ponteiro na tela do grafo. */
const dragging = ref<{ name: string; x: number; y: number } | null>(null)

const noise = (text: string) => (hash(text) % 1000) / 1000

type Point = { x: number; y: number }

/** A barra anda pela sequence: um passo é o que um agente fez num ciclo, entre os tipos marcados. */
type StepType = 'message' | 'goal' | 'subgoal' | 'percept' | 'belief' | 'event' | 'action'
/** Cada tipo pode ser exibido ou escondido; os exibidos também são os passos do replay. */
const STEP_TYPES: { type: StepType; readonly label: string; color: string; icon: IconName }[] = [
  { type: 'message', get label() { return t('step.message') }, color: CONCEPT_COLORS.message.fg, icon: 'chip-message' },
  { type: 'goal', get label() { return t('step.goal') }, color: CONCEPT_COLORS.goal.fg, icon: 'chip-goal' },
  { type: 'percept', get label() { return t('step.percept') }, color: CONCEPT_COLORS.belief.fg, icon: 'filter-environment' },
  { type: 'belief', get label() { return t('step.belief') }, color: CONCEPT_COLORS.belief.fg, icon: 'filter-notes' },
  { type: 'action', get label() { return t('step.action') }, color: CONCEPT_COLORS.action.fg, icon: 'chip-action' },
  { type: 'subgoal', get label() { return t('step.subgoal') }, color: CONCEPT_COLORS.goal.fg, icon: 'chip-intended-means' },
  { type: 'event', get label() { return t('step.event') }, color: CONCEPT_COLORS.event.fg, icon: 'chip-event' },
]
const HIDDEN_KINDS = new Set(['percept_removed', 'plan', 'intention', 'intended_means'])
const typeOf = (e: Activity): StepType =>
  e.kind.startsWith('goal') ? 'goal' : e.kind.startsWith('subgoal') ? 'subgoal' : e.kind.startsWith('action') ? 'action' : e.kind === 'percept_added' ? 'percept' : (e.kind as StepType)
const colorOf = (type: StepType) => STEP_TYPES.find((s) => s.type === type)!.color
const filters = computed({ get: () => new Set(layout.mapTypes as StepType[]), set: (types) => (layout.mapTypes = [...types]) })

interface Step {
  agent: string
  cycle: number
  first: number
  last: number
  time: number
  events: Activity[]
}
const LOG_HISTORY = 600000
/** Tudo o que aconteceu, na ordem da sequence. */
let log: Activity[] = []
const messageEvents = shallowRef<Activity[]>([])
const steps = shallowRef<Step[]>([])
/** Quantos passos já foram mostrados: é a posição da barra no replay. */
const position = ref(0)
const current = computed(() => steps.value[position.value - 1])
const upTo = computed(() => (mode.value === 'live' ? Infinity : (current.value?.last ?? 0)))

function groupSteps(events: Activity[]): Step[] {
  const groups = new Map<string, Step>()
  for (const e of events) {
    if (!filters.value.has(typeOf(e))) continue
    const key = `${e.agent}|${e.cycle}`
    const group = groups.get(key)
    if (group) {
      group.events.push(e)
      group.last = e.sequence
    } else groups.set(key, { agent: e.agent, cycle: e.cycle, first: e.sequence, last: e.sequence, time: e.timeMilliseconds, events: [e] })
  }
  return [...groups.values()]
}
function buildSteps() {
  steps.value = groupSteps(log)
}

const messagesById = computed(() => new Map(messages.value.map((m) => [m.id, m])))
const visible = computed(() => {
  if (mode.value === 'live') return messages.value
  const shown: MasMessage[] = []
  for (const e of messageEvents.value) {
    if (e.sequence > upTo.value) break
    const m = messagesById.value.get(e.content)
    if (m) shown.push(m)
  }
  return shown
})

/** Mensagens trocadas por cada par até o ponto mostrado. */
const pairs = computed(() => pairCounts(visible.value))
/** Os pares que aproximam os agentes: só contam a performativa escolhida. */
const related = computed(() => pairCounts(visible.value, layout.mapPerformative))

/** O menu de performativas do botão de aproximar. */
const arrangeMenu = ref(false)
const performatives = computed(() => {
  const counts = new Map<string, number>()
  for (const m of visible.value) if (m.sender !== m.receiver) counts.set(m.performative, (counts.get(m.performative) ?? 0) + 1)
  const chosen = layout.mapPerformative
  if (chosen && !counts.has(chosen)) counts.set(chosen, 0)
  return [...counts].sort(([x], [y]) => x.localeCompare(y))
})
function arrange(performative: string) {
  layout.mapPerformative = performative
  arrangeMenu.value = false
  goHome()
}
/** Volta à organização padrão: contando todas as performativas e com a vista inicial. */
function resetArrangement() {
  arrange('')
  spreadGoal = 1
  gliding.value = true
  camera.value = overview()
}

/** Onde cada agente está agora. Quem já conversou fica ligado por uma mola e puxa o outro. */
const places = shallowRef(new Map<string, Point>())

/** Posição espontânea, antes de qualquer conversa. */
function spontaneous(name: string, index: number, total: number): Point {
  const { w, h } = size.value
  const side = Math.min(w, h)
  const angle = (2 * Math.PI * (index + (noise(name) - 0.5) * 0.6)) / total - Math.PI / 2
  const far = total < 2 ? 0 : 0.42 * (0.75 + noise(`${name}*`) * 0.4)
  return { x: w / 2 + Math.cos(angle) * far * side, y: h / 2 + Math.sin(angle) * far * side }
}

function simulate(elapsed: number) {
  const { w, h } = size.value
  const list = session.agents
  const next = new Map<string, Point>()
  list.forEach((a, i) => next.set(a.name, { ...(places.value.get(a.name) ?? spontaneous(a.name, i, list.length)) }))
  const held = dragging.value
  const grabbed = held && next.get(held.name)
  if (held && grabbed) Object.assign(grabbed, { x: held.x, y: held.y })

  const closest = RADIUS * 2 + 70
  const nearest = RADIUS * 2 + 170
  const far = Math.max(nearest, Math.min(w, h) * 0.5)
  const pull = 1 - Math.exp(-elapsed / (held ? 350 : 1400))
  const move = (a: string, b: string, distance: number, strength: number, onlyApart: boolean) => {
    const p = next.get(a)
    const q = next.get(b)
    if (!p || !q) return
    const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
    if (onlyApart && length >= distance) return
    const k = ((length - distance) / length) * strength
    const dx = (q.x - p.x) * k
    const dy = (q.y - p.y) * k
    const shareP = held?.name === a ? 0 : held?.name === b ? 1 : 0.5
    p.x += dx * shareP
    p.y += dy * shareP
    q.x -= dx * (1 - shareP)
    q.y -= dy * (1 - shareP)
  }
  if (clock.value < homeUntil) {
    list.forEach((a, i) => {
      const p = next.get(a.name)!
      const home = spontaneous(a.name, i, list.length)
      p.x += (home.x - p.x) * (1 - Math.exp(-elapsed / 300))
      p.y += (home.y - p.y) * (1 - Math.exp(-elapsed / 300))
    })
  }
  for (const { a, b, count } of related.value) {
    move(a, b, pairDistance(count, nearest, far), pull, false)
  }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) move(list[i]!.name, list[j]!.name, closest, 1, true)

  for (const p of next.values()) {
    p.x = Math.min(w - RADIUS - 10, Math.max(RADIUS + 10, p.x))
    p.y = Math.min(h - RADIUS - 28, Math.max(RADIUS + 10, p.y))
  }
  places.value = next
}

/** Ângulo do olho de cada agente, em graus: aponta para o outro lado da última mensagem que ele enviou ou recebeu. */
const gazes = shallowRef(new Map<string, number>())
/** Fora de uma conversa, o olho fica no alto à direita. */
const IDLE_GAZE = -35
/** Parado, cada agente olha para outro agente sorteado e troca de alvo de tempos em tempos. */
const IDLE_LOOK_MIN = 1400
const IDLE_LOOK_SPAN = 3200
const idleLooks = new Map<string, { to: string; until: number }>()
function idleTarget(name: string, now: number) {
  if (layout.reduceMotion) return ''
  const mine = idleLooks.get(name)
  if (mine && now < mine.until && places.value.has(mine.to)) return mine.to
  const others = [...places.value.keys()].filter((n) => n !== name)
  if (!others.length) return ''
  const to = others[Math.floor(Math.random() * others.length)]!
  idleLooks.set(name, { to, until: now + IDLE_LOOK_MIN + Math.random() * IDLE_LOOK_SPAN })
  return to
}

function look(elapsed: number, time: number) {
  const others = new Map<string, string>()
  for (const m of visible.value) {
    if (m.sender === m.receiver) continue
    const start = starts.get(m.id)
    if (start !== undefined && time < start) continue
    others.set(m.sender, m.receiver)
    if (start === undefined || time - start >= FLIGHT * 0.6) others.set(m.receiver, m.sender)
  }
  const share = 1 - Math.exp(-elapsed / 180)
  const next = new Map<string, number>()
  for (const [name, from] of places.value) {
    const to = places.value.get(others.get(name) ?? idleTarget(name, performance.now()))
    const goal = to ? (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI : IDLE_GAZE
    const now = gazes.value.get(name) ?? IDLE_GAZE
    const turn = ((((goal - now) % 360) + 540) % 360) - 180
    next.set(name, now + turn * share)
  }
  gazes.value = next
}

/** Ctrl + roda afasta ou aproxima os agentes uns dos outros, sem mudar o tamanho deles: escala as posições em torno do centro. */
const MIN_SPREAD = 0.6
const MAX_SPREAD = 3
const spread = ref(1)
/** A distância pedida pela roda; a mostrada vai até ela aos poucos. */
let spreadGoal = 1
const spreadOut = (p: Point) => ({ x: size.value.w / 2 + (p.x - size.value.w / 2) * spread.value, y: size.value.h / 2 + (p.y - size.value.h / 2) * spread.value })
const nodes = computed(() =>
  session.agents.flatMap((a) => {
    const at = places.value.get(a.name)
    // o goal fica voltado para o centro, para não sair da tela
    return at ? [{ name: a.name, goalSide: at.x < size.value.w / 2 ? 1 : -1, color: agentColor(a.name), ...spreadOut(at), gaze: gazes.value.get(a.name) ?? IDLE_GAZE }] : []
  }),
)
const byName = computed(() => new Map(nodes.value.map((n) => [n.name, n])))

const playing = ref(true)
const clock = ref(0)
/** Quando saiu cada mensagem ainda em voo, no relógio da animação. */
const starts = new Map<string, number>()
let last = 0
let frame = 0
let homeUntil = 0
/** Velocidade do replay. O ao vivo anda sempre em 1x. */
const SPEEDS = [0.5, 1, 2, 4, 8, 16, 32]
const speed = ref(1)
let lastFrame = 0
/** Quando a animação desenhou o último quadro; com a janela em segundo plano ela para, e as novidades não devem se acumular. */
let lastDrawn = 0
const speedMenu = ref(false)
function pickSpeed(value: number) {
  speed.value = value
  speedMenu.value = false
}

/** Enquanto a barra é arrastada, aparece a curva dos momentos mais ativos. */
const scrubbing = ref(false)
const trackHover = ref(false)
const atFirst = computed(() => mode.value !== 'live' && position.value <= 0)
function startScrub() {
  if (mode.value === 'live') freeze()
  scrubbing.value = true
  const up = () => {
    scrubbing.value = false
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
}
const BINS = 120
/** Curvas geral e de cada agente: quanto aconteceu em torno de cada ponto da barra. */
const activity = computed(() => {
  const list = steps.value
  if (list.length < 2) return []
  const span = Math.max(500, (list[list.length - 1]!.time - list[0]!.time) / 100)
  const bins = Math.min(BINS, list.length)
  const curve = (agent?: string) => {
    const weight = (s: Step) => (!agent || s.agent === agent ? s.events.length : 0)
    let low = 0
    let high = 0
    let count = 0
    const rate = list.map(({ time }) => {
      while (high < list.length && list[high]!.time <= time + span) count += weight(list[high++]!)
      while (list[low]!.time < time - span) count -= weight(list[low++]!)
      return count
    })
    return Array.from({ length: bins }, (_, i) => Math.max(...rate.slice(Math.floor((i * rate.length) / bins), Math.floor(((i + 1) * rate.length) / bins))))
  }
  const total = curve()
  const each = session.agents.map((a) => ({ name: a.name, values: curve(a.name) }))
  // os agentes dividem a mesma escala, para as alturas serem comparáveis entre eles
  const top = Math.max(1, ...each.flatMap((a) => a.values))
  return [
    { name: t('allAgents.curveAll'), color: 'var(--text-muted)', d: curvePath(total, Math.max(...total)) },
    ...each.map((a) => ({ name: a.name, color: agentColor(a.name), d: curvePath(a.values, top) })),
  ]
})
const progress = computed(() => (mode.value === 'live' ? 100 : steps.value.length ? (position.value / steps.value.length) * 100 : 0))
function goHome() {
  homeUntil = clock.value + HOMING
  last = homeUntil - GAP
}
function tick(frameTime: number) {
  const elapsed = lastFrame ? frameTime - lastFrame : 16
  lastFrame = frameTime
  // o relógio da animação corre mais rápido ou mais devagar que o do navegador
  const time = clock.value + elapsed * (mode.value === 'replay' ? speed.value : 1)
  clock.value = time
  lastDrawn = performance.now()
  if (mode.value === 'replay' && playing.value && position.value < steps.value.length && time - last >= GAP) {
    position.value++
    show(position.value)
    last = time
  }
  if (size.value.w) {
    simulate(elapsed)
    look(elapsed, time)
    moveCamera(elapsed)
  }
  frame = requestAnimationFrame(tick)
}

/** Índice do primeiro registro depois da sequence. */
function after(sequence: number) {
  let low = 0
  let high = log.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (log[middle]!.sequence <= sequence) low = middle + 1
    else high = middle
  }
  return low
}
/** Anima o passo e o que aconteceu desde o anterior. */
function show(at: number) {
  const s = steps.value[at - 1]
  if (!s) return
  const from = Math.min(steps.value[at - 2]?.last ?? s.first - 1, s.first - 1)
  const events = log.slice(after(from), after(s.last))
  for (const e of events.filter((e) => e.kind === 'message').slice(-ANIMATED_PER_POLL)) starts.set(e.content, clock.value)
  animate(events)
}

/** Congela o que já aconteceu nos passos e para no último. */
function freeze() {
  buildSteps()
  mode.value = 'replay'
  playing.value = false
  position.value = steps.value.length
  clearEffects()
}
/** Vai a um passo, no replay pausado, e anima só ele. */
function goTo(value: number) {
  if (mode.value === 'live') freeze()
  playing.value = false
  position.value = Math.min(steps.value.length, Math.max(0, value))
  // perto do começo do que está carregado: já busca o pedaço anterior
  if (position.value <= OLDER_MARGIN) void loadOlder()
  clearEffects()
  if (position.value === 0) goHome()
  else show(position.value)
}
function stepBy(delta: number) {
  if (mode.value === 'live') freeze()
  goTo(position.value + delta)
}
/** Toca tudo desde o começo. */
function replay() {
  freeze()
  playing.value = true
  last = 0
  position.value = 0
  goHome()
}
function goLive() {
  mode.value = 'live'
  clearEffects()
}
function togglePlay() {
  if (mode.value === 'live') {
    const head = captionStep.value[0]
    freeze()
    const at = head ? steps.value.findIndex((s) => s.agent === head.agent && s.cycle === head.cycle) : -1
    if (at >= 0) goTo(at + 1)
  } else if (!playing.value && position.value >= steps.value.length) replay()
  else playing.value = !playing.value
}
function toggleFilter(type: StepType) {
  const at = upTo.value
  const next = new Set(filters.value)
  if (!next.delete(type)) next.add(type)
  filters.value = next
  if (mode.value !== 'replay') return
  buildSteps()
  position.value = steps.value.filter((s) => s.first <= at).length
}
const running = computed(() => mode.value === 'live' || playing.value)

const messageChip = (m: MasMessage): StepChip => ({ type: 'message', prefix: t('allAgents.from', { sender: m.sender }), label: `${m.performative}(${m.content})` })
/** Cada origem de crença tem o seu ícone, o mesmo do painel Beliefs: do ambiente, de uma mensagem ou nota mental. */
function beliefIcon(agent: string, content: string): IconName {
  const told = messages.value.some((m) => m.receiver === agent && m.performative === 'tell' && m.content === content)
  return told ? 'filter-messages' : 'filter-notes'
}
function iconOf(e: Activity): IconName {
  if (e.kind === 'percept_added') return 'filter-environment'
  if (e.kind === 'belief') return beliefIcon(e.agent, e.content)
  return CONCEPT_ICON[conceptOf(typeOf(e))]
}
/** O chip de um evento, com o conteúdo cortado em `max` caracteres. */
function describe(e: Activity, max = Infinity): StepChip[] {
  if (e.kind === 'message') {
    const m = messagesById.value.get(e.content)
    return m ? [messageChip(m)] : []
  }
  const text = e.kind.includes('goal') ? `!${e.content}` : e.content
  // o que aconteceu (achieved, done…) vem depois do nome, mais fraco
  const suffix = e.kind.includes('goal') || e.kind.startsWith('action_') ? e.kind.slice(e.kind.indexOf('_') + 1) : undefined
  const type = typeOf(e)
  // a percepção é uma crença vinda do ambiente
  return [{ type: type === 'percept' ? 'belief' : type, label: max === Infinity ? text : short(text, max), suffix, icon: iconOf(e), id: e.kind.includes('goal') ? null : e.entityId, agent: e.agent }]
}

/** Só as mensagens em troca aparecem: a bolinha percorre o arco e o rastro some atrás dela. */
/** Percepções: quando surge uma crença do ambiente, o agente solta uma onda e a crença brota perto e vai até ele. */
interface Sprout {
  id: string
  agent: string
  start: number
  angle: number
  distance: number
  label: string
  color: string
  type: StepType
  icon: IconName
}
const SPROUT_GROW = 350
const SPROUT_TRAVEL = 1000
const SPROUTS_PER_POLL = 2
/** Quantos itens um agente mostra ao mesmo tempo; os mais antigos saem para os novos entrarem, como no replay do começo. */
const MAX_ACTIVE_PER_AGENT = 5
function newest<T extends { agent: string }>(list: T[]) {
  const seen = new Map<string, number>()
  return list.reverse().filter((item) => {
    const n = (seen.get(item.agent) ?? 0) + 1
    seen.set(item.agent, n)
    return n <= MAX_ACTIVE_PER_AGENT
  }).reverse()
}
const RING = 900
const FLASH = 1600
const GOAL_HISTORY = 300000
const ACTIVITY_PAGE = 20000
const OLDER_MARGIN = 20
const sprouts = shallowRef<Sprout[]>([])
const rings = shallowRef<{ id: string; agent: string; start: number }[]>([])
const flashes = shallowRef<{ id: string; agent: string; start: number; color: string }[]>([])
const OUTCOME_COLORS: Record<string, string> = { goal_achieved: CONCEPT_COLORS.goal.fg, goal_failed: 'var(--text-muted)', goal_dropped: 'var(--text-muted)' }

/** Crença: aparece e some perto do agente. */
const blips = shallowRef<{ id: string; agent: string; start: number; angle: number; distance: number; label: string; icon: IconName }[]>([])
const BLIP = 1500
/** Evento (trigger): nasce perto do agente, num ponto qualquer, e sobe um pouco, como se o tivesse disparado. */
const rises = shallowRef<{ id: string; agent: string; start: number; angle: number; distance: number; label: string; icon: IconName }[]>([])
const RISE = 1700
const RISE_HEIGHT = 34
/** Ação: sai do agente, espera lá fora e volta quando chega o resultado. */
const orbs = shallowRef<{ id: string; agent: string; content: string; start: number; end?: number; failed?: boolean; angle: number }[]>([])
const ORB_OUT = 500
const ORB_BACK = 600
const ORB_REACH = 78
const ORB_TIMEOUT = 30000
function clearEffects() {
  starts.clear()
  sprouts.value = []
  blips.value = []
  rises.value = []
  orbs.value = []
}

/** Goals que acabaram há pouco: ficam na tela por um tempo, mesmo os que duram um instante. */
const ended = shallowRef<{ agent: string; content: string; start: number }[]>([])

const goalHistory = shallowRef<Activity[]>([])
const subgoalHistory = shallowRef<Activity[]>([])
/** Em andamento agora, somado a cada leitura; refeito quando entra um pedaço do passado. */
const liveGoals = shallowRef(new Map<string, OpenGoal[]>())
const liveSubgoals = shallowRef(new Map<string, string[]>())
function track(events: Activity[], from = { goals: liveGoals.value, subgoals: liveSubgoals.value }) {
  for (const e of events) {
    if (e.kind.startsWith('goal')) foldGoal(from.goals, e)
    else if (e.kind.startsWith('subgoal')) foldSubgoal(from.subgoals, e)
  }
  // um mapa novo para quem lê perceber a mudança
  liveGoals.value = new Map(from.goals)
  liveSubgoals.value = new Map(from.subgoals)
}
let lastSequence: number | null = null
/** O começo do trecho carregado: o passado anterior a ele é pedido quando o replay chega até lá. */
let firstSequence: number | null = null
const hasOlder = ref(false)
let loadingOlder: Promise<void> | null = null
/** Busca o pedaço anterior do histórico e o põe na frente, sem tirar o replay do passo em que está. */
function loadOlder(): Promise<void> {
  if (!hasOlder.value || firstSequence === null) return Promise.resolve()
  loadingOlder ??= (async () => {
    const res = await activityService.list(null, firstSequence)
    const page = res.data?.activities ?? []
    hasOlder.value = page.length >= ACTIVITY_PAGE
    if (!page.length) return
    firstSequence = page[0]!.sequence
    const at = upTo.value
    log = page.filter((e) => !HIDDEN_KINDS.has(e.kind)).concat(log).slice(0, LOG_HISTORY)
    messageEvents.value = page.filter((e) => e.kind === 'message').concat(messageEvents.value)
    goalHistory.value = page.filter((e) => e.kind.startsWith('goal')).concat(goalHistory.value)
    subgoalHistory.value = page.filter((e) => e.kind.startsWith('subgoal')).concat(subgoalHistory.value)
    track(goalHistory.value.concat(subgoalHistory.value).sort((a, b) => a.sequence - b.sequence), { goals: new Map(), subgoals: new Map() })
    logVersion.value++
    if (mode.value !== 'replay') return
    const shown = position.value
    buildSteps()
    if (shown > 0) position.value = steps.value.filter((s) => s.first <= at).length
    else position.value = 0
  })().finally(() => (loadingOlder = null))
  return loadingOlder
}
/** Vai ao primeiro passo de todo o histórico, carregando o que falta. */
async function goToStart() {
  if (mode.value === 'live') freeze()
  playing.value = false
  while (hasOlder.value) await loadOlder()
  goTo(0)
}
let activityLoaded = false

/** Goals alcançados em menos que isso não desenham o anel: em sequência, eles o deixariam fixo. */
const SHORTEST_GOAL = 500
const goalStarts = new Map<string, number>()
const instantaneous = new Set<number>()
function measureGoals(events: Activity[]) {
  for (const e of events) {
    const key = `${e.agent}|${e.content}`
    if (e.kind === 'goal_started') goalStarts.set(key, e.timeMilliseconds)
    else if (e.kind.startsWith('goal')) {
      if (e.kind === 'goal_achieved' && e.timeMilliseconds - (goalStarts.get(key) ?? e.timeMilliseconds) < SHORTEST_GOAL) instantaneous.add(e.sequence)
      goalStarts.delete(key)
    }
  }
}

const short = (text: string, size: number) => (text.length > size ? `${text.slice(0, size - 1)}…` : text)

/** Anima o que aconteceu agora: a percepção brota e vai até o agente, o goal terminado pisca. */
function animate(events: Activity[]) {
  if (!events.length || performance.now() - lastDrawn > 500) return
  const now = clock.value
  const born: Sprout[] = []
  const waved: { id: string; agent: string; start: number }[] = []
  const counts = new Map<string, number>()
  for (const e of events.filter((e) => e.kind === 'percept_added' && filters.value.has(typeOf(e))).reverse()) {
    const i = counts.get(e.agent) ?? 0
    if (i >= SPROUTS_PER_POLL) continue
    if (i === 0) waved.push({ id: `ring-${e.sequence}`, agent: e.agent, start: now })
    counts.set(e.agent, i + 1)
    born.push({ id: `percept-${e.sequence}`, agent: e.agent, start: now + 150 + i * 180, angle: Math.random() * 2 * Math.PI, distance: 75 + Math.random() * 50, label: short(e.content, 30), color: colorOf(typeOf(e)), type: typeOf(e), icon: iconOf(e) })
  }
  if (filters.value.has('event')) {
    const fired = new Map<string, number>()
    const added = events.flatMap((e) => {
      const i = fired.get(e.agent) ?? 0
      if (e.kind !== 'event' || i >= SPROUTS_PER_POLL) return []
      fired.set(e.agent, i + 1)
      return [{ id: `trigger-${e.sequence}`, agent: e.agent, start: now + i * 220, angle: Math.random() * 2 * Math.PI, distance: RADIUS + 22 + Math.random() * 30, label: short(e.content, 30), icon: iconOf(e) }]
    })
    rises.value = newest([...rises.value.filter((r) => now - r.start < RISE), ...added])
  }
  const done = events.flatMap((e) => (OUTCOME_COLORS[e.kind] && !instantaneous.has(e.sequence) ? [{ id: `flash-${e.sequence}`, agent: e.agent, start: now, color: OUTCOME_COLORS[e.kind]! }] : []))
  if (filters.value.has('belief')) {
    // a crença que é a própria percepção já aparece como percepção
    const perceived = new Set(filters.value.has('percept') ? events.filter((e) => e.kind === 'percept_added').map((e) => `${e.agent}|${e.content}`) : [])
    const shown = new Map<string, number>()
    const added = events.flatMap((e) => {
      const i = shown.get(e.agent) ?? 0
      if (e.kind !== 'belief' || i >= SPROUTS_PER_POLL || perceived.has(`${e.agent}|${e.content}`)) return []
      shown.set(e.agent, i + 1)
      return [{ id: `belief-${e.sequence}`, agent: e.agent, start: now + i * 200, angle: Math.random() * 2 * Math.PI, distance: RADIUS + 22 + Math.random() * 30, label: short(e.content, 30), icon: iconOf(e) }]
    })
    blips.value = newest([...blips.value.filter((b) => now - b.start < BLIP), ...added])
  }
  if (filters.value.has('action')) {
    const list = orbs.value.filter((o) => (o.end === undefined ? now - o.start < ORB_TIMEOUT : now - o.end < ORB_BACK + WAVE)).map((o) => ({ ...o }))
    const shown = new Map<string, number>()
    for (const e of events) {
      if (e.kind !== 'action') continue
      const i = shown.get(e.agent) ?? 0
      if (i >= SPROUTS_PER_POLL) continue
      shown.set(e.agent, i + 1)
      list.push({ id: `action-${e.sequence}`, agent: e.agent, content: e.content, start: now + i * 200, angle: Math.random() * 2 * Math.PI })
    }
    for (const e of events) {
      if (e.kind !== 'action_done' && e.kind !== 'action_failed') continue
      const orb = list.find((o) => o.end === undefined && o.agent === e.agent && o.content === e.content)
      if (!orb) continue
      orb.end = Math.max(now, orb.start + ORB_OUT + 200)
      orb.failed = e.kind === 'action_failed'
    }
    orbs.value = list
  }
  ended.value = [
    ...ended.value.filter((g) => now - g.start < FLASH),
    ...events.flatMap((e) => (OUTCOME_COLORS[e.kind] ? [{ agent: e.agent, content: e.content, start: now }] : [])),
  ]
  sprouts.value = newest([...sprouts.value.filter((s) => now - s.start < SPROUT_GROW + SPROUT_TRAVEL + WAVE), ...born])
  rings.value = [...rings.value.filter((r) => now - r.start < RING), ...waved]
  flashes.value = [...flashes.value.filter((f) => now - f.start < FLASH), ...done.slice(-20)]
}

usePolling(async () => {
  // abre só com o trecho mais recente e segue dali; o passado vem sob demanda (loadOlder)
  const events: Activity[] = []
  for (;;) {
    const res = await activityService.list(lastSequence)
    const page = res.data?.activities
    if (!page?.length) break
    events.push(...page)
    if (firstSequence === null) {
      firstSequence = page[0]!.sequence
      hasOlder.value = page.length >= ACTIVITY_PAGE
    }
    lastSequence = page[page.length - 1]!.sequence
    if (page.length < ACTIVITY_PAGE) break
  }
  const first = !activityLoaded
  activityLoaded = true
  if (!events.length) return
  measureGoals(events)
  track(events)
  logVersion.value++
  log = log.concat(events.filter((e) => !HIDDEN_KINDS.has(e.kind))).slice(-LOG_HISTORY)
  messageEvents.value = messageEvents.value.concat(events.filter((e) => e.kind === 'message'))
  goalHistory.value = goalHistory.value.concat(events.filter((e) => e.kind.startsWith('goal'))).slice(-GOAL_HISTORY)
  subgoalHistory.value = subgoalHistory.value.concat(events.filter((e) => e.kind.startsWith('subgoal'))).slice(-GOAL_HISTORY)
  if (!first && mode.value === 'live') animate(events.slice(-ACTIVITY_PAGE))
}, 1000)

/** Goals principais que cada agente persegue no instante mostrado. */
const pursuing = computed(() => {
  // ao vivo, o conjunto já vem somado; no passado, refaz a conta até o instante mostrado
  if (upTo.value === Infinity) return liveGoals.value
  const open = new Map<string, OpenGoal[]>()
  for (const e of goalHistory.value) {
    if (e.sequence > upTo.value) break
    foldGoal(open, e)
  }
  return open
})

/** Goals que terminaram no passo mostrado ou pouco antes dele. */
function endedBefore(s: Step | undefined) {
  if (!s) return []
  return goalHistory.value.filter((e) => e.kind !== 'goal_started' && e.sequence <= s.last && e.timeMilliseconds > s.time - FLASH)
}

/** Subgoals em andamento no instante mostrado, pela intenção que os liga ao goal principal. */
const activeSubgoals = computed(() => {
  if (upTo.value === Infinity) return liveSubgoals.value
  const open = new Map<string, string[]>()
  for (const e of subgoalHistory.value) {
    if (e.sequence > upTo.value) break
    foldSubgoal(open, e)
  }
  return open
})
const SUBGOALS_PER_GOAL = 2

/** Uma linha por tipo de goal do agente, com o mais recente e quantos foram, para nenhum ficar de fora. */
const goalLines = computed(() => {
  const main = filters.value.has('goal')
  const nested = filters.value.has('subgoal')
  if (!main && !nested) return new Map<string, { text: string; sub: boolean }[]>()
  const agents = new Map<string, Map<string, { content: string; count: number; subs: Map<string, { content: string; count: number }> }>>()
  const add = (agent: string, content: string, intention?: string | null) => {
    const kinds = agents.get(agent) ?? new Map<string, { content: string; count: number; subs: Map<string, { content: string; count: number }> }>()
    const kind = content.split('(')[0]!
    const line = kinds.get(kind) ?? { content, count: 0, subs: new Map<string, { content: string; count: number }>() }
    line.content = content
    line.count++
    for (const sub of activeSubgoals.value.get(`${agent}|${intention}`) ?? []) {
      const name = sub.split('(')[0]!
      line.subs.set(name, { content: sub, count: (line.subs.get(name)?.count ?? 0) + 1 })
    }
    kinds.set(kind, line)
    agents.set(agent, kinds)
  }
  if (mode.value === 'live') {
    for (const g of ended.value) if (clock.value - g.start < FLASH) add(g.agent, g.content)
  } else {
    // no replay vem do histórico, para valer também pausado, voltando ou arrastando a barra
    for (const e of endedBefore(current.value)) add(e.agent, e.content)
  }
  for (const [agent, list] of pursuing.value) for (const goal of list) add(agent, goal.content, goal.intention)
  const label = (content: string, count: number) => short(`!${content}`, 24) + (count > 1 ? ` ×${count}` : '')
  return new Map(
    [...agents].flatMap(([agent, kinds]) => {
      const lines = [...kinds.values()].flatMap((k) => [
        ...(main ? [{ text: label(k.content, k.count), sub: false }] : []),
        ...(nested ? [...k.subs.values()].slice(-SUBGOALS_PER_GOAL).map((s) => ({ text: label(s.content, s.count), sub: true })) : []),
      ])
      return lines.length ? [[agent, lines] as const] : []
    }),
  )
})

const sensed = computed(() => {
  const balls: { id: string; agent: string; x: number; y: number; r: number; icon: IconName; label: string; color: string; opacity: number }[] = []
  const waves: { id: string; to: string; x: number; y: number; r: number; opacity: number }[] = []
  const halos: { id: string; agent: string; x: number; y: number; r: number; opacity: number }[] = []
  const still = layout.reduceMotion
  for (const ring of !still && filters.value.has('percept') ? rings.value : []) {
    const node = byName.value.get(ring.agent)
    const age = clock.value - ring.start
    if (!node || age < 0 || age >= RING) continue
    halos.push({ id: ring.id, agent: ring.agent, x: node.x, y: node.y, r: RADIUS + (1 - (1 - age / RING) ** 2) * RADIUS * 1.2, opacity: WAVE_OPACITY * (1 - age / RING) })
  }
  for (const s of still ? [] : sprouts.value.filter((s) => filters.value.has(s.type))) {
    const node = byName.value.get(s.agent)
    const age = clock.value - s.start
    if (!node || age < 0) continue
    const travel = Math.min(1, Math.max(0, age - SPROUT_GROW) / SPROUT_TRAVEL)
    const away = s.distance * (1 - ease(travel))
    const entered = age - SPROUT_GROW - SPROUT_TRAVEL * unease(Math.max(0, 1 - RADIUS / s.distance))
    if (entered > 0 && entered < WAVE) {
      const spread = 1 - (1 - entered / WAVE) ** 2
      waves.push({ id: s.id, to: s.agent, x: Math.cos(s.angle) * RADIUS, y: Math.sin(s.angle) * RADIUS, r: spread * RADIUS * 2.2, opacity: WAVE_OPACITY * (1 - entered / WAVE) })
    }
    if (travel >= 1) continue
    const grown = Math.min(1, age / SPROUT_GROW)
    balls.push({ id: s.id, agent: s.agent, x: node.x + Math.cos(s.angle) * away, y: node.y + Math.sin(s.angle) * away, r: 4.5 * ease(grown), color: s.color, icon: s.icon, label: s.label, opacity: Math.max(0, Math.min(1, grown, (away - RADIUS) / 20)) })
  }
  for (const b of !still && filters.value.has('belief') ? blips.value : []) {
    const node = byName.value.get(b.agent)
    const age = clock.value - b.start
    if (!node || age < 0 || age >= BLIP) continue
    const shown = Math.min(1, age / 250, (BLIP - age) / 400)
    balls.push({ id: b.id, agent: b.agent, x: node.x + Math.cos(b.angle) * b.distance, y: node.y + Math.sin(b.angle) * b.distance, r: 4.5 * ease(shown), icon: b.icon, label: b.label, color: CONCEPT_COLORS.belief.fg, opacity: shown })
  }
  for (const r of !still && filters.value.has('event') ? rises.value : []) {
    const node = byName.value.get(r.agent)
    const age = clock.value - r.start
    if (!node || age < 0 || age >= RISE) continue
    const shown = Math.min(1, age / 250, (RISE - age) / 450)
    balls.push({ id: r.id, agent: r.agent, x: node.x + Math.cos(r.angle) * r.distance, y: node.y + Math.sin(r.angle) * r.distance - ease(age / RISE) * RISE_HEIGHT, r: 4.5 * ease(Math.min(1, age / 250)), icon: r.icon, label: r.label, color: colorOf('event'), opacity: shown })
  }
  for (const o of filters.value.has('action') ? orbs.value : []) {
    const node = byName.value.get(o.agent)
    const age = clock.value - o.start
    if (!node || age < 0) continue
    const back = o.end === undefined ? 0 : Math.min(1, Math.max(0, clock.value - o.end) / ORB_BACK)
    const entered = o.end === undefined ? 0 : clock.value - o.end - ORB_BACK
    if (entered > 0 && entered < WAVE) {
      const spread = 1 - (1 - entered / WAVE) ** 2
      waves.push({ id: `${o.id}-in`, to: o.agent, x: Math.cos(o.angle) * RADIUS, y: Math.sin(o.angle) * RADIUS, r: spread * RADIUS * 2.2, opacity: WAVE_OPACITY * (1 - entered / WAVE) })
    }
    if (back >= 1 || (o.end === undefined && age >= ORB_TIMEOUT)) continue
    const away = ORB_REACH * ease(Math.min(1, age / ORB_OUT)) * (1 - ease(back))
    // a ondinha é da ação, já fora do agente: na saída ele não faz onda
    const rippled = age - ORB_OUT
    if (rippled >= 0 && rippled < RING) halos.push({ id: `${o.id}-out`, agent: o.agent, x: node.x + Math.cos(o.angle) * ORB_REACH, y: node.y + Math.sin(o.angle) * ORB_REACH, r: 5 + (1 - (1 - rippled / RING) ** 2) * 13, opacity: WAVE_OPACITY * 1.4 * (1 - rippled / RING) })
    balls.push({ id: o.id, agent: o.agent, x: node.x + Math.cos(o.angle) * away, y: node.y + Math.sin(o.angle) * away, r: 5, icon: 'chip-action', label: short(o.content, 30), color: o.failed && back > 0 ? 'var(--text-muted)' : CONCEPT_COLORS.action.fg, opacity: Math.max(0, Math.min(1, (away - RADIUS) / 20)) })
  }
  return still ? { balls, waves: [], halos: [] } : { balls, waves, halos }
})

const flights = computed(() => {
  const counts = new Map<string, number>()
  const links: { id: string; ends: string[]; d: string; color: string; from: { x: number; y: number }; to: { x: number; y: number } }[] = []
  const balls: { id: string; ends: string[]; x: number; y: number; color: string; title: string; label: string; opacity: number }[] = []
  const waves: { id: string; to: string; x: number; y: number; r: number; opacity: number }[] = []
  for (const m of filters.value.has('message') ? visible.value : []) {
    const key = [m.sender, m.receiver].sort().join('|')
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    const start = starts.get(m.id)
    const from = byName.value.get(m.sender)
    const to = byName.value.get(m.receiver)
    if (start === undefined || clock.value < start || !from || !to || from === to) continue
    const elapsed = Math.max(0, clock.value - start)
    if (elapsed >= FLIGHT + TAIL) continue
    const head = ease(Math.min(1, elapsed / FLIGHT))
    const tail = ease(Math.min(1, Math.max(0, elapsed - TAIL) / FLIGHT))
    const control = { x: (from.x + to.x) / 2 - (to.y - from.y) * BEND, y: (from.y + to.y) / 2 + (to.x - from.x) * BEND }
    const p = from
    const q = to
    const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
    const entered = elapsed - FLIGHT * unease(Math.max(0, 1 - RADIUS / length))
    if (entered > 0 && entered < WAVE) {
      const spread = 1 - (1 - entered / WAVE) ** 2
      const toward = Math.hypot(control.x - q.x, control.y - q.y) || 1
      waves.push({ id: m.id, to: m.receiver, x: ((control.x - q.x) / toward) * RADIUS, y: ((control.y - q.y) / toward) * RADIUS, r: spread * RADIUS * 2.2, opacity: WAVE_OPACITY * (1 - entered / WAVE) })
    }
    const color = performativeColors(m.performative).fg
    const at = (u: number) => ({
      x: (1 - u) ** 2 * p.x + 2 * (1 - u) * u * control.x + u ** 2 * q.x,
      y: (1 - u) ** 2 * p.y + 2 * (1 - u) * u * control.y + u ** 2 * q.y,
    })
    if (head - tail > 0.003) {
      const left = 1 - Math.min(1, Math.max(0, elapsed - FLIGHT) / TAIL)
      links.push({
        id: m.id,
        ends: [m.sender, m.receiver],
        d: gumPath({ from: p, control, to: q, inset: GUM_INSET, end: TRAIL.end * left, middle: TRAIL.middle * left, arriving: true }, tail, head),
        color,
        from: at(tail),
        to: at(head),
      })
    }
    if (elapsed < FLIGHT) {
      const u = head
      const { x, y } = at(u)
      const text = `${m.performative}(${m.content})`
      balls.push({ id: m.id, ends: [m.sender, m.receiver], x, y, color, title: `${m.sender} ${m.performative} ${m.receiver}: ${m.content}`, label: text.length > 40 ? `${text.slice(0, 39)}…` : text, opacity: Math.max(0, Math.min(1, Math.min(u, 1 - u) * 6 - 0.4)) })
    }
  }
  return { links, balls, waves: layout.reduceMotion ? [] : waves }
})

/** Ligações de quem já conversou, mostradas enquanto um agente é arrastado. */
const ties = computed(() =>
  pairs.value.flatMap(({ a, b, count }) => {
    const p = byName.value.get(a)
    const q = byName.value.get(b)
    return p && q ? [{ id: `${a}|${b}`, ends: [a, b], d: gumPath({ from: p, control: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, to: q, inset: GUM_INSET, ...gumWidths(count) }) }] : []
  }),
)

/** Zoom e deslocamento da cena: botões no alto à direita, a roda, e arrastar o fundo; Ctrl + roda muda a distância entre os agentes. */
const MIN_ZOOM = 0.5
const MAX_ZOOM = 2
const DEFAULT_ZOOM = 0.85
/** A vista padrão: um pouco afastada, centrada. */
const overview = () => ({ x: (size.value.w / 2) * (1 - DEFAULT_ZOOM), y: (size.value.h / 2) * (1 - DEFAULT_ZOOM), zoom: DEFAULT_ZOOM })
const camera = ref({ x: 0, y: 0, zoom: 1 })
let cameraPlaced = false
watch(size, (s) => {
  if (cameraPlaced || !s.w) return
  cameraPlaced = true
  camera.value = overview()
  savedCamera = overview()
})
const gliding = ref(false)
/** Aproxima ou afasta mantendo parado o ponto (px, py) da tela; sem ponto, o centro. */
function zoomBy(factor: number, px = size.value.w / 2, py = size.value.h / 2, glide = true) {
  if (selected.value) {
    focusZoom.value = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, focusZoom.value * factor))
    return
  }
  const { x, y, zoom } = camera.value
  const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor))
  gliding.value = glide
  camera.value = { x: px - ((px - x) * next) / zoom, y: py - ((py - y) * next) / zoom, zoom: next }
}
function fitView() {
  if (selected.value) {
    savedCamera = overview()
    select(null)
    return
  }
  gliding.value = true
  camera.value = overview()
}
function onWheel(e: WheelEvent) {
  const box = root.value?.getBoundingClientRect()
  if (!box) return
  e.preventDefault()
  if (e.ctrlKey) {
    spreadGoal = Math.min(MAX_SPREAD, Math.max(MIN_SPREAD, spreadGoal * Math.exp(-e.deltaY * 0.002)))
    return
  }
  zoomBy(Math.exp(-e.deltaY * 0.002), e.clientX - box.left, e.clientY - box.top)
}
function pan(e: PointerEvent) {
  const from = { x: e.clientX - camera.value.x, y: e.clientY - camera.value.y }
  gliding.value = false
  const move = (ev: PointerEvent) => {
    camera.value = { ...camera.value, x: ev.clientX - from.x, y: ev.clientY - from.y }
  }
  const up = (ev: PointerEvent) => {
    if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) select(null)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

/** Agente clicado: abre a lateral dele no passo mostrado. */
const selected = computed(() => session.focused)
const FOCUS_ZOOM = 1.8
const focusZoom = ref(FOCUS_ZOOM)
/** A câmera de antes do foco, para onde ela volta. */
let savedCamera: { x: number; y: number; zoom: number } | null = null
let restoring = false
function select(name: string | null) {
  session.focused = name
}
watch(
  () => session.focused,
  (name, before) => {
    if (name) {
      if (!before && !restoring) savedCamera = { ...camera.value }
      restoring = false
      focusZoom.value = FOCUS_ZOOM
      session.selectAgent(name)
    } else if (before) restoring = true
  },
)
/** Leva a câmera aos poucos até o agente em foco, no meio do espaço livre entre as janelas, ou de volta. */
function moveCamera(elapsed: number) {
  if (spread.value !== spreadGoal) {
    const next = spread.value + (spreadGoal - spread.value) * (1 - Math.exp(-elapsed / 110))
    spread.value = layout.reduceMotion || Math.abs(spreadGoal - next) < 0.002 ? spreadGoal : next
  }
  if (dragging.value) return
  const node = selected.value ? byName.value.get(selected.value) : undefined
  let goal = restoring ? savedCamera : null
  if (node) {
    const { w, h } = size.value
    const left = 0
    // Beliefs e Intentions abrem lado a lado no alto à direita, como na Timeline
    const right = session.agentWindows.length ? Math.min(2, session.agentWindows.length) * 334 : 0
    const x = left + Math.max(100, (w - left - right) / 2)
    goal = { x: x - node.x * focusZoom.value, y: h / 2 - node.y * focusZoom.value, zoom: focusZoom.value }
  }
  if (!goal) return
  gliding.value = false
  const share = 1 - Math.exp(-elapsed / 170)
  const at = camera.value
  const next = { x: at.x + (goal.x - at.x) * share, y: at.y + (goal.y - at.y) * share, zoom: at.zoom + (goal.zoom - at.zoom) * share }
  if (!node && Math.abs(next.x - goal.x) < 0.5 && Math.abs(next.y - goal.y) < 0.5 && Math.abs(next.zoom - goal.zoom) < 0.005) {
    camera.value = goal
    restoring = false
  } else camera.value = next
}
/** Com um agente em foco, o que não é dele fica meio transparente. */
const hovered = ref<string | null>(null)
const dim = (...names: string[]) => (!selected.value || names.includes(selected.value) ? 1 : 0.2)
/** O ciclo em que o agente estava na sequence mostrada. */
function cycleAt(agent: string, sequence: number) {
  for (let i = after(sequence) - 1; i >= 0; i--) if (log[i]!.agent === agent) return log[i]!.cycle
  return null
}
watch([selected, upTo, mode], () => {
  if (selected.value) session.cycle = mode.value === 'live' ? null : (cycleAt(selected.value, upTo.value) ?? session.agents.find((a) => a.name === selected.value)?.oldestCycle ?? null)
})

const dock = useAllAgentsDockStore()
const DOCK_KEYS = computed<PanelKey[]>(() => (selected.value ? ['activity'] : ['console', 'msgs', 'activity']))
/** Com um agente em foco, Intentions, Events e Beliefs são janelas; os demais painéis são abas do dock. */
const isOpen = (key: PanelKey) => (FLOATING_KEYS.includes(key) ? !!session.sidePanels[key] : !dock.hidden.includes(key))
const togglePanel = (key: PanelKey) => (FLOATING_KEYS.includes(key) ? session.toggleWindow(key) : dock.toggle(key))
function resetLayout() {
  dock.reset()
  layout.resetWindows()
  spreadGoal = 1
  if (!selected.value) fitView()
}
const groupBy = ref<'agent' | 'entity'>('agent')
watch(selected, (name) => (groupBy.value = name ? 'entity' : 'agent'))
const logVersion = ref(0)
const GRAPH_BINS = 120
/** Gráficos do painel Activity, agrupados por agente ou por tipo de entidade; cada linha se expande no outro. */
let bins: ActivityBins | null = null
/** As contagens em dia: soma só o que chegou; refaz ao abrir o painel e quando entra um pedaço do passado. */
function countedBins() {
  const first = log[0]!.sequence
  if (!bins || first < bins.firstSequence) {
    const senderOf = (e: Activity) => messagesById.value.get(e.content)?.sender
    bins = new ActivityBins(GRAPH_BINS, log, typeOf, senderOf)
    return bins
  }
  let from = log.length
  while (from > 0 && log[from - 1]!.sequence > bins.lastSequence) from--
  bins.append(log, from)
  return bins
}
const graphs = computed<{ rows: Curve[]; first: number; span: number }>(() => {
  if (!dock.shown.has('activity')) bins = null
  if (!dock.shown.has('activity') || !logVersion.value || log.length < 2) return { rows: [], first: 0, span: 1 }
  const counted = countedBins()
  const first = counted.origin
  const span = counted.span
  const values = (key: string) => counted.values(key)
  const peak = (keys: string[]) => Math.max(1, ...keys.flatMap(values))
  const curve = (name: string, color: string, key: string, top = peak([key])): Curve => ({ name, color, d: curvePath(values(key), top) })
  const agents = session.agents.map((a) => a.name)
  const chosen = selected.value
  let rows: Curve[]
  if (groupBy.value === 'agent') {
    // cada tipo na sua escala, senão os raros somem ao lado dos frequentes
    const top = peak(agents.map((a) => `agent:${a}`))
    rows = [
      { ...curve(t('allAgents.curveAll'), 'var(--text-muted)', 'all'), children: STEP_TYPES.map((t) => curve(t.label, t.color, `type:${t.type}`)) },
      ...agents.map((a) => ({ ...curve(a, agentColor(a), `agent:${a}`, top), children: STEP_TYPES.map((t) => curve(t.label, t.color, `${a}:${t.type}`)) })),
    ]
  } else
    rows = STEP_TYPES.map((t) => {
      if (chosen) return curve(t.label, t.color, `${chosen}:${t.type}`)
      const top = peak(agents.map((a) => `${a}:${t.type}`))
      return { ...curve(t.label, t.color, `type:${t.type}`), children: agents.map((a) => curve(a, agentColor(a), `${a}:${t.type}`, top)) }
    })
  return { rows, first, span }
})

/** Os logs dos agentes viram balões ao lado deles, como mensagens de chat, e somem depois de alguns segundos. */
const BUBBLE_MS = 5000
const showLogs = computed({ get: () => layout.mapLogs, set: (on) => (layout.mapLogs = on) })
const LOG_COLOR = 'var(--text)'
const BUBBLES_PER_AGENT = 3
const BUBBLE_FADE = 900
const logAgents = computed(() => session.agents.map((a) => a.name))
const { lines: logLines } = useConsole({ agents: logAgents, until: ref(null), live: ref(true), enabled: ref(true) })
const bubbleGroups = computed(() => {
  if (!showLogs.value) return []
  void clock.value
  const now = mode.value === 'live' ? Date.now() : current.value?.time
  if (!now) return []
  const list = logLines.value
  const per = new Map<string, { id: number; text: string; full: string; time: number; cycle: number; age: number }[]>()
  for (let i = list.length - 1, seen = 0; i >= 0 && seen < 600; i--, seen++) {
    const l = list[i]!
    if (l.timeMilliseconds > now) continue
    const age = now - l.timeMilliseconds
    if (age > BUBBLE_MS) break
    const mine = per.get(l.agent) ?? []
    if (mine.length < BUBBLES_PER_AGENT) {
      mine.push({ id: l.sequence, text: short(l.text.trim(), 34), full: l.text.trim(), time: l.timeMilliseconds, cycle: l.cycle, age })
      per.set(l.agent, mine)
    }
  }
  return [...per].flatMap(([agent, items]) => {
    const node = byName.value.get(agent)
    if (!node) return []
    const side = node.goalSide > 0 ? -1 : 1
    return [{ agent, side, items: items.map((b, i) => ({ ...b, w: Math.min(284, b.text.length * 7.2 + 22), y: node.y - RADIUS * 0.9 - 28 - i * 32, opacity: layout.reduceMotion ? 1 : Math.min(1, b.age / 150 + 0.2, (BUBBLE_MS - b.age) / BUBBLE_FADE) })), x: node.x + side * RADIUS * 0.75, y: node.y - RADIUS * 0.9 }]
  })
})
/** O passo descrito na legenda: o do replay; ao vivo, o último do agente clicado (ou de qualquer um). */
const captionStep = computed(() => {
  if (mode.value !== 'live') return current.value?.events ?? []
  const events: Activity[] = []
  if (!logVersion.value) return events
  const shown = (e: Activity) => filters.value.has(typeOf(e))
  let i = log.length - 1
  while (i >= 0 && !(shown(log[i]!) && (!selected.value || log[i]!.agent === selected.value))) i--
  const last = log[i]
  for (let back = i; last && back >= 0 && i - back < 2000; back--) {
    const e = log[back]!
    if (e.agent === last.agent && e.cycle === last.cycle && shown(e)) events.unshift(e)
  }
  return events
})
const CHIPS = 4
const MORE_CHIPS = 3
/** Quantas legendas cobrem o mapa de cada vez: as de quem executou por último. */
const CAPTIONS = 3
const chipLimit = ref(CHIPS)
watch(() => `${captionStep.value[0]?.agent}|${captionStep.value[0]?.cycle}`, () => (chipLimit.value = CHIPS))
const caption = computed(() => {
  const events = captionStep.value
  const head = events[0]
  if (!head) return null
  const items = groupRepeated(events.slice(0, chipLimit.value).flatMap((e) => describe(e, 40)))
  return { agent: head.agent, cycle: head.cycle, items, more: Math.max(0, events.length - chipLimit.value) }
})
/** As legendas: a do agente da sequência atual com o passo inteiro, as dos outros mais recentes com a última coisa que executaram. */
const extra = reactive(new Map<string, number>())
const captions = computed(() => {
  const head = caption.value
  const list = mode.value === 'live' ? (logVersion.value ? groupSteps(log.slice(-3000)) : []) : steps.value.slice(0, position.value)
  const last = new Map<string, { cycle: number; events: Activity[] }>()
  for (let i = list.length - 1; i >= 0 && last.size < session.agents.length; i--) {
    const s = list[i]!
    if (last.has(s.agent)) continue
    const events = s.events.filter((e) => filters.value.has(typeOf(e)))
    if (events.length) last.set(s.agent, { cycle: s.cycle, events })
  }
  const wanted = [...new Set([head?.agent, selected.value, ...last.keys()])].filter((name): name is string => !!name && (name === head?.agent || last.has(name)))
  return wanted.slice(0, CAPTIONS).reverse().flatMap((name) => {
    if (head && name === head.agent) return [{ ...head, active: true }]
    const seen = last.get(name)
    return seen ? [{ agent: name, cycle: seen.cycle, items: groupRepeated(seen.events.slice(0, CHIPS + (extra.get(name) ?? 0)).flatMap((e) => describe(e, 40))), more: Math.max(0, seen.events.length - CHIPS - (extra.get(name) ?? 0)), active: false }] : []
  })
})
/** Mostrar mais para o replay no passo da legenda, senão o ao vivo o trocaria logo em seguida. */
function showMore() {
  const head = captionStep.value[0]
  if (mode.value === 'live' && head) {
    freeze()
    const at = steps.value.findIndex((s) => s.agent === head.agent && s.cycle === head.cycle)
    if (at >= 0) goTo(at + 1)
  }
  playing.value = false
  void nextTick(() => (chipLimit.value += MORE_CHIPS))
}
const marker = computed(() => (current.value ? Math.min(1, Math.max(0, (current.value.time - graphs.value.first) / graphs.value.span)) : null))

/** Vai ao passo daquele momento, apontado nos gráficos de atividade. */
function resizeDock(e: PointerEvent) {
  const start = { y: e.clientY, height: dock.height }
  const move = (ev: PointerEvent) => (dock.height = Math.min(Math.max(120, start.height + start.y - ev.clientY), Math.max(120, window.innerHeight * 0.7)))
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
/** O balão de log: cantos arredondados, e o de baixo do lado do agente quase reto, no mais recente (`side` 1 à direita do agente, -1 à esquerda, 0 sem). */
function bubblePath(x: number, y: number, w: number, side: number) {
  const r = 8
  const h = 28
  const q = 2
  const bl = side > 0 ? q : r
  const br = side < 0 ? q : r
  return `M ${x + r} ${y} H ${x + w - r} Q ${x + w} ${y} ${x + w} ${y + r} V ${y + h - br} Q ${x + w} ${y + h} ${x + w - br} ${y + h} H ${x + bl} Q ${x} ${y + h} ${x} ${y + h - bl} V ${y + r} Q ${x} ${y} ${x + r} ${y} Z`
}
/** O balão de log aberto: a mensagem inteira num popover perto dele. */
const logPop = ref<{ agent: string; cycle: number; text: string; x: number; y: number } | null>(null)
let logWasLive = false
/** Fecha o popover e retoma de onde o log pausou: ao vivo, volta ao vivo; no replay, volta a tocar. */
function closeLog() {
  if (!logPop.value) return
  logPop.value = null
  if (logWasLive) goLive()
  else if (position.value < steps.value.length) playing.value = true
}
function openLog(agent: string, b: { full: string; time: number; cycle: number }, e: MouseEvent) {
  const box = root.value?.getBoundingClientRect()
  if (!box) return
  if (!logPop.value) logWasLive = mode.value === 'live'
  if (mode.value === 'live') freeze()
  let before = 0
  while (before < steps.value.length && steps.value[before]!.time < b.time) before++
  goTo(Math.min(steps.value.length, before + 1))
  logPop.value = { agent, cycle: b.cycle, text: b.full, x: Math.max(8, Math.min(box.width - 328, e.clientX - box.left)), y: Math.max(8, Math.min(box.height - 168, e.clientY - box.top + 12)) }
}
function seek(fraction: number) {
  const time = graphs.value.first + fraction * graphs.value.span
  if (mode.value === 'live') freeze()
  let low = 0
  let high = steps.value.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (steps.value[middle]!.time <= time) low = middle + 1
    else high = middle
  }
  if (low !== position.value) goTo(low)
}

function drag(name: string, e: PointerEvent) {
  const box = root.value?.getBoundingClientRect()
  if (!box) return
  let moved = false
  const move = (ev: PointerEvent) => {
    if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return
    moved = true
    const { x, y, zoom } = camera.value
    const centre = { x: size.value.w / 2, y: size.value.h / 2 }
    dragging.value = { name, x: centre.x + ((ev.clientX - box.left - x) / zoom - centre.x) / spread.value, y: centre.y + ((ev.clientY - box.top - y) / zoom - centre.y) / spread.value }
  }
  const up = () => {
    if (!moved) select(selected.value === name ? null : name)
    dragging.value = null
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}

let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (!entry) return
    const { width: w, height: h } = entry.contentRect
    const dx = (w - size.value.w) / 2
    const dy = (h - size.value.h) / 2
    places.value = new Map([...places.value].map(([name, p]) => [name, { x: p.x + dx, y: p.y + dy }]))
    size.value = { w, h }
  })
  if (root.value) observer.observe(root.value)
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  // sair para um ciclo pedido (chat, Life cycle, aviso) mantém o ciclo; sair por conta própria volta ao ao vivo
  session.cycle = session.arrival?.cycle ?? null
  session.arrival = null
  session.focused = null
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <section :aria-label="$t('allAgents.label')" style="flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column">
  <div class="mi-bar mi-playbar" :class="{ 'mi-scrubbing': scrubbing }">
    <AgentSwitcher />
    <div class="mi-cyc">
    <div class="mi-cycgroup">
      <IconButton icon="first" :label="$t('allAgents.first')" :style="{ opacity: atFirst ? 'var(--op-dim)' : 1 }" @click="goToStart" />
      <IconButton icon="previous" :label="$t('allAgents.previous')" :style="{ opacity: atFirst ? 'var(--op-dim)' : 1 }" @click="stepBy(-1)" />
      <IconButton :icon="running ? 'pause' : 'play'" :size="14" :label="running ? $t('allAgents.pause') : $t('allAgents.play')" @click="togglePlay" />
      <IconButton icon="next" :label="$t('allAgents.next')" :style="{ opacity: mode === 'live' ? 0.6 : 1 }" @click="stepBy(1)" />
      <IconButton icon="last" :label="$t('allAgents.last')" :style="{ opacity: mode === 'live' ? 0.6 : 1 }" @click="goLive" />
    </div>
    </div>
    <div class="mi-track" @pointerenter="trackHover = true" @pointerleave="trackHover = false">
        <ActivityRows v-if="(scrubbing || trackHover) && activity.length" class="mi-activity" :rows="scrubbing ? activity : activity.slice(0, 1)" />
      <div class="mi-trackrow">
        <input class="mi-progress" type="range" min="0" :max="mode === 'live' ? 1 : steps.length" :value="mode === 'live' ? 1 : position" :style="{ '--p': `${progress}%` }" :aria-label="$t('allAgents.step')" @pointerdown="startScrub" @input="goTo(Number(($event.target as HTMLInputElement).value))" />
        <span v-if="mode === 'replay'" class="mi-stepcount" :title="$t('allAgents.stepOf', { total: steps.length })">
          <Icon name="sequence" />
          {{ position }} / {{ steps.length }}
        </span>
      </div>
    </div>
    <div style="position: relative; display: inline-flex; margin-left: auto">
      <Button variant="ghost" style="padding: 0 var(--sp-4)" :title="$t('allAgents.speed')" :aria-label="$t('allAgents.speed')" aria-haspopup="menu" :aria-expanded="speedMenu" @click="speedMenu = !speedMenu">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 12a6 6 0 1 1 11 0" /><path d="M8 9.5l3-3" /><circle cx="8" cy="9.5" r="1" /></svg>
        {{ speed }}x
      </Button>
      <template v-if="speedMenu">
        <div class="mi-scrim" @click="speedMenu = false" />
        <div role="menu" :aria-label="$t('allAgents.speed')" class="mi-pop mi-speeds">
          <MenuItem v-for="s in SPEEDS" :key="s" role="menuitemradio" :selected="s === speed" @click="pickSpeed(s)">{{ s }}x</MenuItem>
        </div>
      </template>
    </div>
  </div>
  <div style="flex: 1 1 0; min-height: 0; min-width: 0; display: flex">
    <div style="flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column">
    <div ref="root" class="mi-mapbg" style="position: relative; flex: 1 1 0; min-height: 0; overflow: hidden">
      <svg width="100%" height="100%" style="position: absolute; inset: 0; user-select: none; touch-action: none" @pointerdown="pan" @wheel="onWheel">
        <g :class="{ 'mi-glide': gliding }" :style="{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }">
        <path v-for="l in ties" :key="l.id" :d="l.d" style="fill: var(--text-muted)" :fill-opacity="dragging ? 0.45 * dim(...l.ends) : hovered && l.ends.includes(hovered) ? 0.45 : 0" class="mi-tie" />
        <g v-for="l in flights.links" :key="l.id" class="mi-dim" :style="{ opacity: dim(...l.ends) }">
          <linearGradient :id="`mi-trail-${l.id}`" gradientUnits="userSpaceOnUse" :x1="l.from.x" :y1="l.from.y" :x2="l.to.x" :y2="l.to.y">
            <stop offset="0" :style="{ stopColor: l.color, stopOpacity: 0.45 }" />
            <stop offset="1" :style="{ stopColor: l.color, stopOpacity: 0.9 }" />
          </linearGradient>
          <path :d="l.d" :fill="`url(#mi-trail-${l.id})`" />
        </g>
        <circle v-for="h in sensed.halos" :key="h.id" class="mi-dim" :style="{ opacity: dim(h.agent) }" :cx="h.x" :cy="h.y" :r="h.r" fill="none" stroke="var(--orb-hi)" stroke-width="2" :stroke-opacity="h.opacity" />
        <g v-for="b in flights.balls" :key="`${b.id}-label`" class="mi-dim" :style="{ opacity: dim(...b.ends) }">
          <text :x="b.x" :y="b.y + 21" text-anchor="middle" :style="{ fill: b.color, stroke: 'var(--bg-main)', strokeWidth: '4px', paintOrder: 'stroke', fontSize: 'var(--fs-small)', pointerEvents: 'none' }" :opacity="b.opacity">{{ b.label }}</text>
        </g>
        <g v-for="b in sensed.balls" :key="`${b.id}-label`" class="mi-dim" :style="{ opacity: dim(b.agent) }">
          <text :x="b.x" :y="b.y + 21" text-anchor="middle" :style="{ fill: b.color, stroke: 'var(--bg-main)', strokeWidth: '4px', paintOrder: 'stroke', fontSize: 'var(--fs-small)', pointerEvents: 'none' }" :opacity="b.opacity">{{ b.label }}</text>
        </g>
        <g v-for="b in flights.balls" :key="b.id" class="mi-dim" :style="{ opacity: dim(...b.ends) }">
          <title>{{ b.title }}</title>
          <circle :cx="b.x" :cy="b.y" r="9" style="fill: var(--bg-main)" />
          <Icon name="chip-message" :size="13" :x="b.x - 6.5" :y="b.y - 6.5" :style="{ color: b.color }" />
        </g>
        <g v-for="b in sensed.balls" :key="b.id" class="mi-dim" :style="{ opacity: dim(b.agent) }">
          <circle :cx="b.x" :cy="b.y" :r="b.r * 2" style="fill: var(--bg-main)" />
          <Icon :name="b.icon" :size="b.r * 2.8" :x="b.x - b.r * 1.4" :y="b.y - b.r * 1.4" :style="{ color: b.color }" />
        </g>
        <clipPath id="mi-agent-clip"><circle :r="RADIUS" /></clipPath>
        <g v-for="n in nodes" class="mi-agent-node mi-dim" :key="n.name" @pointerenter="hovered = n.name" @pointerleave="hovered = null" :transform="`translate(${n.x} ${n.y})`" :style="{ opacity: dim(n.name) }" @pointerdown.prevent.stop="drag(n.name, $event)">
          <g class="mi-breathe" :style="{ animationDelay: `-${noise(n.name) * 4}s` }">
          <circle :r="RADIUS" :style="{ fill: n.color }" />
          <g clip-path="url(#mi-agent-clip)">
            <circle v-for="w in [...flights.waves, ...sensed.waves].filter((wave) => wave.to === n.name)" :key="w.id" :cx="w.x" :cy="w.y" :r="w.r" fill="var(--orb-hi)" :fill-opacity="w.opacity" />
          </g>
          <g :transform="`rotate(${n.gaze}) translate(13 0)`">
            <g class="mi-lid" :class="{ 'mi-shut': dragging?.name === n.name }">
            <ellipse class="mi-blink" rx="6.5" ry="11" :style="{ fill: eyeColor(n.name), animationDelay: `-${noise(`${n.name}!`) * 5}s` }" />
            </g>
          </g>
          </g>
          <Transition name="mi-fade">
            <circle v-if="goalLines.get(n.name)?.some((line) => !line.sub)" class="mi-goal" :r="RADIUS + 7" fill="none" :style="{ stroke: CONCEPT_COLORS.goal.fg }" stroke-width="2" stroke-dasharray="9 7" />
          </Transition>
          <Transition name="mi-fade">
            <circle v-if="goalLines.get(n.name)?.some((line) => line.sub)" class="mi-goal" :r="RADIUS + 3" fill="none" :style="{ stroke: CONCEPT_COLORS.goal.fg }" stroke-width="1" stroke-opacity="0.45" stroke-dasharray="3 5" />
          </Transition>
          <circle v-for="f in flashes.filter((f) => filters.has('goal') && f.agent === n.name && clock >= f.start && clock - f.start < FLASH)" :key="f.id" :r="RADIUS + 7" fill="none" :style="{ stroke: f.color }" stroke-width="2.5" :stroke-opacity="1 - (clock - f.start) / FLASH" />
          <Transition name="mi-fade">
            <g v-if="goalLines.has(n.name)" :style="{ color: CONCEPT_COLORS.goal.fg }" style="pointer-events: none">
              <g v-for="(line, i) in goalLines.get(n.name)" :key="i" :transform="`translate(0 ${(n.y < 120 ? 15 : -15) * i})`" :opacity="line.sub ? 0.6 : 1">
                <Icon :name="line.sub ? 'chip-intended-means' : 'chip-goal'" :size="line.sub ? 10 : 13" :x="n.goalSide > 0 ? RADIUS * 0.8 + (line.sub ? 10 : 0) : -RADIUS * 0.8 - (line.sub ? 20 : 13)" :y="-RADIUS - (line.sub ? 12 : 14)" />
                <text :x="n.goalSide * (RADIUS * 0.8 + (line.sub ? 24 : 17))" :y="-RADIUS - 3" :text-anchor="n.goalSide > 0 ? 'start' : 'end'" :style="{ fontSize: line.sub ? '10.5px' : '11.5px' }" style="fill: currentColor; stroke: var(--bg-main); stroke-width: 4px; paint-order: stroke">{{ line.text }}</text>
              </g>
            </g>
          </Transition>
          <circle v-if="selected === n.name || hovered === n.name || dragging?.name === n.name" :r="RADIUS + 13" fill="none" style="stroke: var(--text)" stroke-width="1.5" stroke-opacity="0.7" />
          <text text-anchor="middle" :y="RADIUS + 18" style="fill: var(--text); font-size: var(--fs-body)">{{ n.name }}</text>
        </g>
        <g v-for="g in bubbleGroups" :key="`${g.agent}-bubbles`" class="mi-dim" :style="{ opacity: dim(g.agent), pointerEvents: 'none' }">
          <g v-for="(b, i) in g.items" :key="b.id" :opacity="Math.max(0, b.opacity) * (i === 0 ? 1 : i === 1 ? 0.55 : 0.3)" style="pointer-events: all; cursor: pointer" @click.stop="openLog(g.agent, b, $event)">
            <path :d="bubblePath(g.side > 0 ? g.x : g.x - b.w, b.y, b.w, i === 0 ? g.side : 0)" style="fill: var(--bg-card); stroke: var(--bd)" />
            <text :x="(g.side > 0 ? g.x : g.x - b.w) + 11" :y="b.y + 18.5" style="fill: var(--text); font-size: var(--fs-body)">{{ b.text }}</text>
          </g>
        </g>
        </g>
      </svg>
      <AgentWindows :agent="selected" />
      <template v-if="logPop">
        <div style="position: absolute; inset: 0; z-index: calc(var(--z-popover) - 1)" @click="closeLog()" />
        <div role="dialog" :aria-label="$t('allAgents.logOf', { agent: logPop.agent })" class="mi-pop" :style="{ left: `${logPop.x}px`, top: `${logPop.y}px`, width: '320px', maxHeight: '180px', padding: 'var(--sp-8)', gap: 'var(--sp-4)', zIndex: 'var(--z-popover)' }" @keydown.esc="closeLog()">
          <div style="display: flex; align-items: center; gap: var(--sp-8); font-size: inherit; color: var(--text)">
            <span :title="$t('agents.agent')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="agents" :size="12" />{{ logPop.agent }}</span>
            <span :title="$t('agents.cycle')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="cycle" :size="11" />{{ logPop.cycle }}</span>
            <IconButton icon="close" :label="$t('common.close')" muted :size="14" style="margin-left: auto; color: var(--text-muted)" @click="closeLog()" />
          </div>
          <div class="mi-selectable" style="white-space: pre-wrap; overflow-wrap: anywhere; overflow-y: auto; font-size: var(--fs-small); padding: var(--sp-8) 0; color: var(--text); user-select: text">{{ logPop.text }}</div>
        </div>
      </template>
      <div class="mi-hud">
      <div class="mi-captions">
        <div v-for="c in captions" :key="c.agent" class="mi-caption" :class="{ 'mi-active': c.active }">
          <span class="mi-who">
            <span :title="$t('agents.agent')"><Icon name="agents" :size="12" />{{ c.agent }}</span>
            <span :title="$t('agents.cycle')"><Icon name="cycle" :size="11" />{{ c.cycle }}</span>
          </span>
          <EntityChip v-for="(item, i) in c.items" :key="i" :type="item.type" :label="item.label" :prefix="item.prefix" :suffix="item.suffix" :id="item.id" :agent="item.agent" :icon-name="item.icon" icon />
          <button v-if="c.more" type="button" class="mi-bchip mi-more" :title="$t('allAgents.showMoreTitle', { shown: Math.min(MORE_CHIPS, c.more), count: c.more })" @click="c.active ? showMore() : extra.set(c.agent, (extra.get(c.agent) ?? 0) + MORE_CHIPS)">{{ $t('allAgents.showMore', { count: c.more }) }}</button>
        </div>
      </div>
      <div class="mi-tools">
        <div class="mi-zoombox" role="group" :aria-label="$t('allAgents.zoom')" style="opacity: 1">
          <IconButton icon="fit" :label="$t('allAgents.fit')" muted @click="fitView" />
          <IconButton icon="minimize" :label="$t('allAgents.zoomOut')" muted @click="zoomBy(1 / 1.2)" />
          <IconButton icon="zoom-in" :label="$t('allAgents.zoomIn')" muted @click="zoomBy(1.2)" />
        </div>
        <div class="mi-zoombox mi-arrange" role="group" :aria-label="$t('allAgents.arrange')" style="opacity: 1">
          <IconButton icon="organize" :label="$t('allAgents.arrangeNear')" :selected="!!layout.mapPerformative" :pressed="!!layout.mapPerformative" @click="arrangeMenu = !arrangeMenu" />
          <IconButton icon="reset-layout" :label="$t('allAgents.resetArrangement')" @click="resetArrangement" />
          <template v-if="arrangeMenu">
            <div class="mi-scrim" @click="arrangeMenu = false" />
            <div role="menu" :aria-label="$t('allAgents.arrangeBy')" class="mi-pop mi-performatives">
              <div class="mi-menuhead" aria-hidden="true">{{ $t('allAgents.organizeBy') }}</div>
              <MenuItem role="menuitemradio" :selected="!layout.mapPerformative" @click="arrange('')">{{ $t('allAgents.anyPerformative') }}</MenuItem>
              <MenuItem v-for="[name, count] in performatives" :key="name" role="menuitemradio" :selected="layout.mapPerformative === name" @click="arrange(name)">
                <span :style="{ color: performativeColors(name).fg }">{{ name }}</span><span class="mi-muted" style="margin-left: auto">{{ count }}</span>
              </MenuItem>
            </div>
          </template>
        </div>
      <div role="group" :aria-label="$t('allAgents.shown')" class="mi-player">
        <template v-for="f in STEP_TYPES" :key="f.type">
          <!-- os logs ligados por padrão ficam antes dos tipos que começam desligados -->
          <IconButton v-if="f.type === 'subgoal'" icon="console" :size="15" :label="showLogs ? $t('allAgents.hideLogs') : $t('allAgents.showLogs')" :pressed="showLogs" :style="{ color: showLogs ? LOG_COLOR : 'var(--text-muted)', opacity: showLogs ? 1 : 'var(--op-faint)' }" @click="showLogs = !showLogs" />
          <IconButton :icon="f.icon" :size="15" :label="$t(filters.has(f.type) ? 'allAgents.hideType' : 'allAgents.showType', { what: f.label.toLowerCase() })" :pressed="filters.has(f.type)" :style="{ color: filters.has(f.type) ? f.color : 'var(--text-muted)', opacity: filters.has(f.type) ? 1 : 'var(--op-faint)' }" @click="toggleFilter(f.type)" />
        </template>
      </div>
      </div>
      </div>
    </div>
    <template v-if="dock.tree">
      <div class="mi-dockgrip" role="separator" aria-orientation="horizontal" :aria-label="$t('allAgents.resizeHeight')" @pointerdown.prevent="resizeDock" />
      <div class="mi-dockbox" :style="{ height: `${dock.height}px` }">
        <DockHost :model="dock">
          <template #actions-console><ConsoleActions /></template>
          <template #actions-code><SourceActions /></template>
          <template #actions-msgs><MessagesActions :mas="!selected" /></template>
          <template #actions-chat><ChatActions /></template>
          <template #body-code><SourcePanel /></template>
          <template #body-msgs><MessagesPanel :mas="!selected" /></template>
          <template #body-reason><ReasoningPanel /></template>
          <template #actions-activity>
            <IconButton icon="agents" :label="$t('allAgents.groupAgent')" :selected="groupBy === 'agent'" :pressed="groupBy === 'agent'" @click="groupBy = 'agent'" />
            <IconButton icon="entities" :label="$t('allAgents.groupEntity')" :selected="groupBy === 'entity'" :pressed="groupBy === 'entity'" @click="groupBy = 'entity'" />
          </template>
          <template #body-console><ConsolePanel :everyone="!selected" /></template>
          <template #body-activity>
            <div style="flex: 1 1 0; min-height: 0; overflow: auto; padding: var(--sp-4) var(--sp-12) var(--sp-8)"><ActivityRows :rows="graphs.rows" :marker="marker" seekable @seek="seek" /></div>
          </template>
        </DockHost>
      </div>
    </template>
    </div>
    <ChatSideColumn v-if="layout.chatSide" />
    <aside class="mi-rail mi-rail-r" :aria-label="$t('panel.sidebar')">
      <IconButton icon="sparkle" :label="PANELS.chat.rail" :selected="layout.chatOpen" :pressed="layout.chatOpen" @click="layout.toggleChat()" />
      <IconButton v-for="key in DOCK_KEYS" :key="key" :icon="PANELS[key].icon" :label="key === 'console' ? $t('panel.consoleAll') : PANELS[key].title" :selected="!dock.hidden.includes(key)" :pressed="!dock.hidden.includes(key)" @click="dock.toggle(key)" />
      <div v-if="selected" style="width: 20px; height: 1px; background: var(--border); margin: var(--sp-2) 0" />
      <IconButton v-for="key in selected ? RAIL_ORDER.filter((k) => k !== 'chat') : []" :key="key" :icon="key === 'code' ? 'rail-code' : key === 'reason' ? 'rail-reasoning' : PANELS[key].icon" :label="PANELS[key].rail" :selected="isOpen(key)" :pressed="isOpen(key)" @click="togglePanel(key)" />
      <IconButton icon="reset-layout" :label="$t('panel.resetLayout')" style="margin-top: auto" @click="resetLayout" />
    </aside>
  </div>
  </section>
</template>

<style scoped>
.mi-glide {
  transition: transform var(--dur) var(--ease);
}
.mi-tie {
  transition: fill-opacity var(--dur-slow) var(--ease);
}
.mi-dim {
  transition: opacity var(--dur-slow) var(--ease);
}
.mi-agent-node {
  animation: mi-appear 0.5s ease;
}
.mi-breathe {
  animation: mi-breathe 4s ease-in-out infinite;
}
@keyframes mi-breathe {
  50% {
    transform: scale(1.05);
  }
}
.mi-blink {
  animation: mi-blink 5s ease-in-out infinite;
}
@keyframes mi-blink {
  0%,
  92%,
  100% {
    transform: scaleY(1);
  }
  96% {
    transform: scaleY(0.12);
  }
}
@media (prefers-reduced-motion: reduce) {
  .mi-breathe,
  .mi-blink {
    animation: none;
  }
}
.mi-lid {
  transition: transform var(--dur) var(--ease);
}
.mi-shut {
  transform: scaleY(0.12);
}
/* a barra de cima, como a da visão do agente */
.mi-playbar {
  width: 100%;
  gap: var(--sp-8);
  flex-wrap: nowrap;
}
.mi-player,
.mi-tools .mi-zoombox {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  padding: var(--sp-4);
  background: var(--bg-card);
  border: 1px solid var(--bd);
  border-radius: var(--r-lg);
}
.mi-captions {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sp-8);
  max-height: 45vh;
  overflow: auto;
}
.mi-hud > .mi-captions {
  pointer-events: none;
}
.mi-captions :deep(.mi-belief),
.mi-captions .mi-more,
.mi-who > span {
  pointer-events: auto;
}
.mi-caption {
  display: flex;
  flex-shrink: 0;
  max-width: min(420px, 100%);
  align-items: center;
  justify-content: safe flex-start;
  gap: var(--sp-4);
  flex-wrap: wrap;
  min-height: 24px;
  font-size: var(--fs-body);
  color: var(--text-muted);
}
.mi-caption.mi-active .mi-who {
  color: var(--text);
}
.mi-caption > * {
  flex-shrink: 0;
}
/* numa linha própria, acima dos chips, ao dobro da distância entre eles */
.mi-who {
  display: flex;
  justify-content: flex-start;
  flex-basis: 100%;
  gap: var(--sp-8);
  margin-bottom: var(--sp-4);
}
.mi-who > span {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-4);
  font-variant-numeric: tabular-nums;
}
.mi-more {
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
}
.mi-tools {
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  gap: var(--sp-4);
}
.mi-arrange {
  position: relative;
}
.mi-performatives {
  right: 0;
  bottom: calc(100% + 8px);
  min-width: 200px;
}
.mi-menuhead {
  padding: var(--sp-4) var(--sp-8);
  font-size: var(--fs-small);
  color: var(--text-muted);
  border-bottom: 1px solid var(--bd);
}
.mi-speeds {
  right: 0;
  top: calc(100% + 8px);
  min-width: 76px;
}
.mi-playbar {
  position: relative;
}
.mi-hud {
  position: absolute;
  z-index: var(--z-raised);
  left: 12px;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: flex-end;
  gap: var(--sp-8);
  pointer-events: none;
}
.mi-hud > * {
  pointer-events: auto;
}
.mi-hud .mi-tools {
  flex: 0 0 auto;
}
.mi-dockgrip {
  flex: 0 0 8px;
  margin-top: calc(var(--sp-4) * -1);
  cursor: row-resize;
  position: relative;
  z-index: var(--z-raised);
}
.mi-dockbox {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  margin-top: calc(var(--sp-4) * -1);
}
.mi-dockbox > .mi-grid {
  flex: 1 1 0;
}
.mi-track {
  position: absolute;
  z-index: var(--z-sticky);
  top: calc(100% + var(--sp-4));
  left: var(--sp-4);
  right: calc(37px + var(--sp-4));
  box-sizing: border-box;
  padding: var(--sp-8) var(--sp-12);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  background: var(--bg-card);
  border: 1px solid var(--bd);
  border-radius: var(--r-lg);
  opacity: 0;
  pointer-events: none;
  transition: opacity var(--dur-fast) var(--ease) var(--dur);
}
.mi-playbar .mi-cyc::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 14px;
}
.mi-trackrow {
  display: flex;
  align-items: center;
  gap: var(--sp-8);
}
.mi-trackrow .mi-progress {
  flex: 1 1 0;
  min-width: 0;
}
.mi-stepcount {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-4);
  font-size: var(--fs-small);
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
  white-space: nowrap;
}
.mi-track::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: calc(var(--sp-4) * -1);
  height: var(--sp-4);
}
.mi-playbar:hover .mi-track,
.mi-playbar.mi-scrubbing .mi-track,
.mi-track:hover,
.mi-track:focus-within {
  opacity: 1;
  pointer-events: auto;
  transition-delay: 0s;
}
.mi-activity {
  width: 100%;
  max-height: 60vh;
  overflow: hidden;
  pointer-events: none;
  margin-bottom: var(--sp-4);
}
.mi-progress {
  appearance: none;
  width: 100%;
  height: 14px;
  margin: 0;
  background: transparent;
  cursor: pointer;
}
.mi-progress::-webkit-slider-runnable-track {
  height: 2px;
  border-radius: 0;
  background: linear-gradient(to right, var(--text-muted) var(--p), var(--bd) var(--p));
}
.mi-progress::-webkit-slider-thumb {
  appearance: none;
  width: 2px;
  height: 14px;
  margin-top: -6px;
  border-radius: var(--r-sm);
  background: var(--text-muted);
}
.mi-progress::-moz-range-track {
  height: 2px;
  border-radius: 0;
  background: var(--bd);
}
.mi-progress::-moz-range-progress {
  height: 2px;
  background: var(--text-muted);
}
.mi-progress::-moz-range-thumb {
  width: 2px;
  height: 14px;
  border: none;
  border-radius: var(--r-sm);
  background: var(--text-muted);
}
.mi-fade-enter-active,
.mi-fade-leave-active {
  transition: opacity var(--dur) var(--ease);
}
.mi-fade-enter-from,
.mi-fade-leave-to {
  opacity: 0;
}
.mi-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--text-muted);
  transition: background var(--dur) var(--ease);
}
.mi-live-on {
  background: var(--live);
}
.mi-goal {
  animation: mi-spin 8s linear infinite;
}
@keyframes mi-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes mi-appear {
  from {
    opacity: 0;
  }
}
</style>
