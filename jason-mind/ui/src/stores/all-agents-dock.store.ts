import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { bottomPanels, floatingPanels, insertLeaf, layoutOf, leavesOf, moveBetween, moveKeys, removeLeaf, resizeSplit, setActive } from '@/features/layout/domain/dock-tree'
import type { DockNode, DropSide, Leaf, PanelKey } from '@/features/layout/domain/dock-tree'
import { useSessionStore } from '@/stores/session.store'

const DOCKABLE: PanelKey[] = ['console', 'activity', 'code', 'reason', 'msgs']

const DOCK_KEY = 'mind-inspector:agents-dock:v2'

interface Arrangement {
  tree: DockNode | null
  windows: Leaf[]
}

function load(): { overview?: Arrangement; focus?: Arrangement; height?: number } {
  try {
    return JSON.parse(localStorage.getItem(DOCK_KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** O dock de baixo do "All agents": as mesmas operações do dock da visão do agente, numa árvore só dele; sem foco começa com o Console, as Messages do sistema e a Activity; com um agente em foco, abre os painéis dele. */
export const useAllAgentsDockStore = defineStore('all-agents-dock', () => {
  const overviewTree = (): DockNode => ({ k: 'console', t: ['console', 'msgs', 'activity'] })
  const session = useSessionStore()
  const defaultOverview = (): Arrangement => ({ tree: overviewTree(), windows: [] })
  const defaultFocus = (): Arrangement => ({ tree: { ...bottomPanels(), t: ['console', 'reason', 'msgs', 'code', 'activity'] } as DockNode, windows: floatingPanels() })
  const saved = load()
  let overview = saved.overview ?? defaultOverview()
  let focus = saved.focus ?? defaultFocus()
  const start = session.focused !== null ? focus : overview
  session.agentWindows = start.windows
  const tree = ref<DockNode | null>(start.tree)
  /** Altura do dock, em pixels. */
  const height = ref(saved.height ?? 260)

  const shown = computed(() => new Set(layoutOf(tree.value).leaves.map(({ leaf }) => leaf.k)))
  const hidden = computed(() => DOCKABLE.filter((k) => !leavesOf(tree.value).includes(k)))

  function show(key: PanelKey) {
    if (!hidden.value.includes(key)) return
    const sib = leavesOf(tree.value)[0]
    tree.value = insertLeaf(tree.value, key, sib ? { sib, side: 'tab' } : { root: 'bottom' })
  }
  function toggle(key: PanelKey) {
    if (hidden.value.includes(key)) show(key)
    else hide(key)
  }
  const hide = (key: PanelKey) => (tree.value = removeLeaf(tree.value, key))
  function activate(key: PanelKey) {
    if (tree.value) tree.value = setActive(tree.value, key)
  }
  const move = (keys: PanelKey[], sib: PanelKey, side: DropSide, index?: number) => (tree.value = moveKeys(tree.value, keys, sib, side, index))
  const moveBetweenPanels = (keys: PanelKey[], before: PanelKey, after: PanelKey) => (tree.value = moveBetween(tree.value, keys, before, after))
  function resize(path: number[], index: number, deltaFraction: number) {
    if (tree.value) tree.value = resizeSplit(tree.value, path, index, deltaFraction)
  }

  /** O layout de cada estado (sem foco e com foco) é guardado ao trocar, e volta como o usuário o deixou. */
  /** Volta os painéis, com e sem foco, ao padrão. */
  function reset() {
    overview = defaultOverview()
    focus = defaultFocus()
    const next = session.focused !== null ? focus : overview
    tree.value = next.tree
    session.agentWindows = next.windows
    height.value = 260
  }
  watch(
    () => session.focused !== null,
    (focused) => {
      const leaving: Arrangement = { tree: tree.value, windows: session.agentWindows }
      if (focused) overview = leaving
      else focus = leaving
      const next = focused ? focus : overview
      tree.value = next.tree
      session.agentWindows = next.windows
    },
  )

  watch(
    [tree, height, () => session.agentWindows],
    () => {
      const current: Arrangement = { tree: tree.value, windows: session.agentWindows }
      const focused = session.focused !== null
      localStorage.setItem(DOCK_KEY, JSON.stringify({ overview: focused ? overview : current, focus: focused ? current : focus, height: height.value }))
    },
    { deep: true },
  )

  return { tree, height, reset, shown, hidden, show, hide, toggle, activate, move, moveBetweenPanels, resize }
})
