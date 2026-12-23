import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import {
  FLOATING_KEYS,
  bottomPanels,
  floatingPanels,
  DEFAULT_HIDDEN,
  DEFAULT_PLACE,
  PANEL_KEYS,
  defaultTree,
  insertLeaf,
  moveBetween,
  moveKeys,
  leavesOf,
  removeLeaf,
  resizeSplit,
  setActive,
} from '@/features/layout/domain/dock-tree'
import type { DockNode, DropSide, Leaf, PanelKey } from '@/features/layout/domain/dock-tree'

export type ViewMode = 'cycle' | 'timeline'
export type Theme = 'light' | 'dark'

const VARS_KEY = 'mind-ui.vars-open'
const CHAT_FLOAT_KEY = 'mind-ui.chat-floating'
const LAYOUT_KEY = 'mind-inspector:agent-layout:v10'
const THEME_KEY = 'mind-inspector:theme'
const MOTION_KEY = 'mind-inspector:reduce-motion'
const TEXT_SIZE_KEY = 'mind-inspector:text-size'
const CHAT_AUTO_KEY = 'mind-ui.chat-width-auto'
const MAP_SHOWN_KEY = 'mind-inspector:map-shown'

/** A parte da janela que o chat ocupa por padrão. */
export const CHAT_WIDTH_SHARE = 0.3
/** A coluna do chat não fica mais estreita que isto, nem no padrão. */
export const CHAT_WIDTH_MIN = 260

/** Tamanhos de texto: cada um é o fator que multiplica todos os font-size da UI (`--font-scale`); o layout não ganha zoom. */
export const TEXT_SIZES = [
  { key: 'small', label: 'settings.textSize.small', scale: 0.9 },
  { key: 'default', label: 'settings.textSize.default', scale: 1 },
  { key: 'large', label: 'settings.textSize.large', scale: 1.15 },
  { key: 'xlarge', label: 'settings.textSize.xlarge', scale: 1.3 },
] as const
export type TextSize = (typeof TEXT_SIZES)[number]['key']

function loadTextSize(): TextSize {
  const saved = localStorage.getItem(TEXT_SIZE_KEY)
  return TEXT_SIZES.some((t) => t.key === saved) ? (saved as TextSize) : 'default'
}

/** Sem escolha salva, segue o pedido do sistema por menos animação. */
function loadReduceMotion(): boolean {
  const saved = localStorage.getItem(MOTION_KEY)
  if (saved !== null) return saved === 'true'
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** O que o mapa de todos os agentes mostra (os tipos ligados na barra e os logs) e como os organiza. */
function loadMapShown(): { types: string[]; logs: boolean; performative: string } {
  const fallback = { types: ['message', 'goal', 'percept', 'belief', 'action'], logs: true, performative: '' }
  try {
    const saved = JSON.parse(localStorage.getItem(MAP_SHOWN_KEY) ?? 'null') as Partial<typeof fallback> | null
    return {
      types: Array.isArray(saved?.types) ? saved.types : fallback.types,
      logs: typeof saved?.logs === 'boolean' ? saved.logs : fallback.logs,
      performative: typeof saved?.performative === 'string' ? saved.performative : fallback.performative,
    }
  } catch {
    return fallback
  }
}

interface Persisted {
  tree: DockNode | null
  floating: Leaf[]
  bottomTree: DockNode | null
  timelineHeight: number
  agentsWidth: number
  varsWidth: number
  /** Largura da coluna do chat ajustada à mão; nulo enquanto vale o padrão de 30% da janela. */
  chatWidth: number | null
  agentsOpen: boolean
  chatSide: boolean
  chatFloatOpen: boolean
  /** Posição e tamanho do chat flutuante; nulo enquanto vale o padrão. */
  chatBox: ChatBox | null
  /** Onde a pessoa deixou cada janela flutuante, por grupo de janelas. */
  windows: Record<WindowGroup, Partial<Record<PanelKey, WindowPlace>>>
}

export interface ChatBox {
  x: number
  y: number
  w: number
  h: number
}

export type WindowGroup = 'timeline' | 'agents'

export interface WindowPlace {
  x: number
  y: number
  w: number
  h: number
  z: number
  /** Tamanho que a pessoa quer; a janela só encolhe abaixo dele quando a área útil não comporta. */
  w0: number
  h0: number
  /** Borda da área útil a que a janela está ancorada (a mais próxima) e a distância dela. É daqui que x/y são recalculados. */
  ax: 'l' | 'r'
  ay: 't' | 'b'
  mx: number
  my: number
}

const noWindows = (): Persisted['windows'] => ({ timeline: {}, agents: {} })

const onlyFloating = (leaves: Leaf[]): Leaf[] =>
  leaves.flatMap((l) => {
    const t = (l.t ?? [l.k]).filter((k) => FLOATING_KEYS.includes(k))
    if (!t.length) return []
    return [t.length === 1 ? { k: t[0]! } : { k: t.includes(l.k) ? l.k : t[0]!, t }]
  })

function initial(): Persisted {
  let tree = defaultTree()
  for (const key of DEFAULT_HIDDEN) tree = removeLeaf(tree, key) ?? tree
  return { tree, floating: floatingPanels(), bottomTree: bottomPanels(), timelineHeight: 260, agentsWidth: 200, varsWidth: 200, chatWidth: null, agentsOpen: true, chatSide: false, chatFloatOpen: false, chatBox: null, windows: noWindows() }
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY)
    if (raw) {
      const stored = { ...initial(), ...(JSON.parse(raw) as Partial<Persisted>) }
      /** Uma vez só: a largura salva antes do padrão de 30% é descartada para o novo padrão aparecer. */
      if (localStorage.getItem(CHAT_AUTO_KEY) === null) {
        stored.chatWidth = null
        localStorage.setItem(CHAT_AUTO_KEY, 'true')
      }
      return { ...stored, floating: onlyFloating(stored.floating) }
    }
  } catch {
    /* layout corrompido: volta ao padrão */
  }
  return initial()
}

/** Layout do inspetor: árvore de painéis, barra de agentes, tema e visão (ciclo ou Timeline). Salvo no navegador. */
export const useLayoutStore = defineStore('layout', () => {
  const saved = load()
  const tree = ref<DockNode | null>(saved.tree)
  const floating = ref<Leaf[]>(saved.floating)
  const timelineTree = ref<DockNode | null>(saved.bottomTree)
  const timelineHeight = ref(saved.timelineHeight)
  const agentsOpen = ref(saved.agentsOpen)
  const agentsWidth = ref(saved.agentsWidth)
  const varsWidth = ref(saved.varsWidth)
  /** Coluna do chat na Timeline e no "All agents" (na visão do agente o chat é uma folha da árvore). */
  const chatSide = ref(saved.chatSide)
  const chatWidth = ref<number | null>(saved.chatWidth)
  /** A largura da janela, para o padrão de 30% acompanhar o redimensionamento. */
  const windowWidth = ref(window.innerWidth)
  window.addEventListener('resize', () => (windowWidth.value = window.innerWidth))
  /** A largura da coluna do chat: a ajustada à mão, ou 30% da janela enquanto ninguém ajustou. */
  const chatColumnWidth = computed(() => chatWidth.value ?? Math.max(CHAT_WIDTH_MIN, Math.round(windowWidth.value * CHAT_WIDTH_SHARE)))
  /** O chat como janela flutuante (em qualquer visão) em vez de ancorado; a escolha fica salva. */
  const chatFloating = ref(localStorage.getItem(CHAT_FLOAT_KEY) === 'true')
  const chatFloatOpen = ref(saved.chatFloatOpen)
  const chatBox = ref<ChatBox | null>(saved.chatBox)
  const windows = ref(saved.windows)
  /**
   * O painel Variables do Source: `null` é automático (aberto só quando há valores a mostrar); abrir ou fechar na mão
   * guarda a escolha. Ausente no armazenamento é automático, nunca uma escolha.
   */
  const varsChoice = ref<boolean | null>((() => {
    const raw = localStorage.getItem(VARS_KEY)
    return raw === 'true' ? true : raw === 'false' ? false : null
  })())
  watch(varsChoice, (value) => (value === null ? localStorage.removeItem(VARS_KEY) : localStorage.setItem(VARS_KEY, String(value))))
  watch(chatFloating, (value) => localStorage.setItem(CHAT_FLOAT_KEY, String(value)))
  const view = ref<ViewMode>('cycle')
  /** Sobe a cada reset: quem guarda posições locais (as janelas flutuantes) descarta as suas. */
  const resetCount = ref(0)
  const theme = ref<Theme>((localStorage.getItem(THEME_KEY) as Theme | null) ?? 'dark')

  watch([tree, floating, timelineTree, timelineHeight, agentsWidth, varsWidth, chatWidth, agentsOpen, chatSide, chatFloatOpen, chatBox, windows], () => localStorage.setItem(LAYOUT_KEY, JSON.stringify({ chatWidth: chatWidth.value, tree: tree.value, floating: floating.value, bottomTree: timelineTree.value, timelineHeight: timelineHeight.value, agentsWidth: agentsWidth.value, varsWidth: varsWidth.value, agentsOpen: agentsOpen.value, chatSide: chatSide.value, chatFloatOpen: chatFloatOpen.value, chatBox: chatBox.value, windows: windows.value })), { deep: true })
  watch(theme, (value) => localStorage.setItem(THEME_KEY, value))
  const reduceMotion = ref(loadReduceMotion())
  /** Tamanho do texto da UI toda, aplicado na hora em `--font-scale` e lembrado entre as visitas. */
  const textSize = ref<TextSize>(loadTextSize())
  watch(textSize, (value) => {
    localStorage.setItem(TEXT_SIZE_KEY, value)
    applyTextSize(value)
  })
  applyTextSize(textSize.value)
  function toggleReduceMotion() {
    reduceMotion.value = !reduceMotion.value
    localStorage.setItem(MOTION_KEY, String(reduceMotion.value))
  }

  const shownOnMap = loadMapShown()
  const mapTypes = ref<string[]>(shownOnMap.types)
  const mapLogs = ref(shownOnMap.logs)
  /** A performativa que conta para aproximar os agentes no mapa; vazia conta todas. */
  const mapPerformative = ref(shownOnMap.performative)
  watch([mapTypes, mapLogs, mapPerformative], () => localStorage.setItem(MAP_SHOWN_KEY, JSON.stringify({ types: mapTypes.value, logs: mapLogs.value, performative: mapPerformative.value })))

  const timeline = computed(() => view.value === 'timeline')

  /** Devolve as janelas flutuantes à posição e ao tamanho originais. */
  function resetWindows() {
    windows.value = noWindows()
    chatBox.value = null
    resetCount.value++
  }

  /** Painéis à vista na visão atual: os ancorados (ciclo) ou as janelas flutuantes (Timeline). */
  const visible = computed(() => {
    const on = new Set(timeline.value ? [...floating.value.flatMap((l) => l.t ?? [l.k]), ...leavesOf(timelineTree.value), ...(chatSide.value ? ['chat' as PanelKey] : [])] : leavesOf(tree.value))
    if (chatFloating.value) on.delete('chat')
    if (chatFloating.value && chatFloatOpen.value) on.add('chat')
    return Object.fromEntries(PANEL_KEYS.map((k) => [k, on.has(k)])) as Record<PanelKey, boolean>
  })

  function show(key: PanelKey) {
    if (key === 'chat' && chatFloating.value) {
      chatFloatOpen.value = true
      return
    }
    if (visible.value[key]) return
    if (timeline.value) {
      if (key === 'chat') {
        chatSide.value = true
        return
      }
      if (FLOATING_KEYS.includes(key)) {
        floating.value = [...floating.value, { k: key }]
        return
      }
      const sib = leavesOf(timelineTree.value)[0]
      timelineTree.value = insertLeaf(timelineTree.value, key, sib ? { sib, side: 'tab' } : { root: 'bottom' })
      return
    }
    const place = DEFAULT_PLACE[key]
    tree.value = insertLeaf(tree.value, key, place.sib ? { sib: place.sib, side: place.side ?? 'right' } : { root: place.root ?? 'bottom' })
  }

  function hide(key: PanelKey) {
    if (key === 'chat' && chatFloating.value) {
      chatFloatOpen.value = false
      return
    }
    if (key === 'chat' && timeline.value) {
      chatSide.value = false
      return
    }
    if (!timeline.value) {
      tree.value = removeLeaf(tree.value, key)
      return
    }
    if (leavesOf(timelineTree.value).includes(key)) {
      timelineTree.value = removeLeaf(timelineTree.value, key)
      return
    }
    floating.value = floating.value.flatMap((l) => {
      const t = (l.t ?? [l.k]).filter((x) => x !== key)
      if (!t.length) return []
      return [t.length === 1 ? { k: t[0]! } : { k: t.includes(l.k) ? l.k : t[0]!, t }]
    })
  }

  /** O chat está à vista, ancorado (coluna ou folha) ou flutuante. */
  const chatOpen = computed(() => (chatFloating.value ? chatFloatOpen.value : chatSide.value))
  /** Mostra ou esconde o chat onde ele estiver: na janela flutuante ou na coluna (Timeline e All agents). */
  function toggleChat() {
    if (chatFloating.value) chatFloatOpen.value = !chatFloatOpen.value
    else chatSide.value = !chatSide.value
  }

  /** Solta o chat numa janela flutuante, ou o devolve ao lugar ancorado. */
  function setChatFloating(on: boolean) {
    if (on === chatFloating.value) return
    if (on) {
      chatSide.value = false
      if (tree.value && leavesOf(tree.value).includes('chat')) tree.value = removeLeaf(tree.value, 'chat')
      chatFloating.value = true
      chatFloatOpen.value = true
      return
    }
    chatFloating.value = false
    chatFloatOpen.value = false
    chatSide.value = true
    if (!timeline.value) show('chat')
  }

  function toggle(key: PanelKey) {
    if (visible.value[key]) hide(key)
    else show(key)
  }

  function activate(key: PanelKey) {
    if (!timeline.value) {
      if (tree.value) tree.value = setActive(tree.value, key)
      return
    }
    if (timelineTree.value && leavesOf(timelineTree.value).includes(key)) timelineTree.value = setActive(timelineTree.value, key)
    floating.value = floating.value.map((l) => ((l.t ?? [l.k]).includes(key) && l.t ? { ...l, k: key } : l))
  }

  /** Move uma aba ou um contêiner para junto de `sib` (gesto de arrastar do dock). */
  function move(keys: PanelKey[], sib: PanelKey, side: DropSide, index?: number) {
    if (timeline.value) timelineTree.value = moveKeys(timelineTree.value, keys, sib, side, index)
    else tree.value = moveKeys(tree.value, keys, sib, side, index)
  }

  /** Move uma aba ou um contêiner para entre dois vizinhos (a divisória que redimensiona). */
  function moveBetweenPanels(keys: PanelKey[], before: PanelKey, after: PanelKey) {
    if (timeline.value) timelineTree.value = moveBetween(timelineTree.value, keys, before, after)
    else tree.value = moveBetween(tree.value, keys, before, after)
  }

  function resize(path: number[], index: number, deltaFraction: number) {
    const target = timeline.value ? timelineTree : tree
    if (target.value) target.value = resizeSplit(target.value, path, index, deltaFraction)
  }

  function reset() {
    const fresh = initial()
    tree.value = fresh.tree
    floating.value = fresh.floating
    timelineTree.value = fresh.bottomTree
    timelineHeight.value = fresh.timelineHeight
    agentsWidth.value = fresh.agentsWidth
    varsWidth.value = fresh.varsWidth
    varsChoice.value = null
    chatWidth.value = fresh.chatWidth
    chatSide.value = false
    chatFloating.value = false
    chatFloatOpen.value = false
    agentsOpen.value = fresh.agentsOpen
    resetWindows()
  }

  function applyTextSize(size: TextSize) {
    const scale = TEXT_SIZES.find((t) => t.key === size)?.scale ?? 1
    document.documentElement.style.setProperty('--font-scale', String(scale))
  }

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }

  return { tree, floating, timelineTree, timelineHeight, agentsOpen, agentsWidth, varsWidth, varsChoice, chatSide, chatWidth, chatColumnWidth, chatFloating, chatFloatOpen, chatBox, windows, chatOpen, toggleChat, setChatFloating, view, resetCount, theme, reduceMotion, toggleReduceMotion, mapTypes, mapLogs, mapPerformative, textSize, resetWindows, visible, show, hide, toggle, activate, move, moveBetweenPanels, resize, reset, toggleTheme }
})
