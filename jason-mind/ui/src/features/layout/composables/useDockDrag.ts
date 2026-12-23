import { ref } from 'vue'
import type { Ref } from 'vue'
import { t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import { useLayoutStore } from '@/stores/layout.store'
import { dropSide, leavesOf, nodeAt, isLeaf } from '../domain/dock-tree'
import type { DockNode, DropSide, PanelKey } from '../domain/dock-tree'

/** O que o dock precisa de quem guarda a árvore: o layout da visão do agente ou o do "All agents". */
export interface DockModel {
  tree: DockNode | null
  hide(key: PanelKey): unknown
  activate(key: PanelKey): unknown
  move(keys: PanelKey[], sib: PanelKey, side: DropSide, index?: number): unknown
  moveBetweenPanels(keys: PanelKey[], before: PanelKey, after: PanelKey): unknown
  resize(path: number[], index: number, deltaFraction: number): unknown
}

export interface DropHint {
  left: number
  top: number
  width: number
  height: number
  label: string
  /** Linha de inserção entre duas abas (só quando solta numa barra de abas). */
  line?: { left: number; top: number; height: number }
}

const LABELS: Record<Exclude<DropSide, 'tab'>, MessageKey> = {
  left: 'drop.left',
  right: 'drop.right',
  top: 'drop.top',
  bottom: 'drop.bottom',
}
const THRESHOLD = 5

interface Box {
  left: number
  top: number
  width: number
  height: number
}
type Target =
  | { kind: 'between'; before: PanelKey; after: PanelKey; box: Box; label: string }
  | { kind: 'panel'; sib: PanelKey; side: DropSide; index?: number; box: Box; label: string; line?: { x: number; top: number; height: number } }

const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, width: r.width, height: r.height })

/**
 * Gesto de arrastar painéis no dock: pega uma aba (só ela) ou o contêiner inteiro, mostra onde cairá e move
 * ao soltar. Soltar numa barra de abas insere a aba entre as outras (inclusive reordenando as do próprio
 * grupo), nas bordas de um painel o divide, e na divisória entre dois painéis cria um painel entre eles.
 */
export function useDockDrag(host: Ref<HTMLElement | null>, model?: DockModel) {
  const layout: DockModel = model ?? useLayoutStore()
  const hint = ref<DropHint | null>(null)
  const dragging = ref(false)

  const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom

  function between(x: number, y: number, keys: PanelKey[]): Target | null {
    const handle = [...(host.value?.querySelectorAll<HTMLElement>('.mi-split') ?? [])].find((h) => inside(h.getBoundingClientRect(), x, y))
    if (!handle || !layout.tree) return null
    const path = handle.dataset.path ? handle.dataset.path.split('.').map(Number) : []
    const index = Number(handle.dataset.index)
    const parent = nodeAt(layout.tree, path)
    if (isLeaf(parent)) return null
    const pick = (i: number) => leavesOf(parent.ch[i]!).find((k) => !keys.includes(k))
    const before = pick(index)
    const after = pick(index + 1)
    if (!before || !after) return null
    return { kind: 'between', before, after, box: boxOf(handle.getBoundingClientRect()), label: '' }
  }

  function targetAt(x: number, y: number, keys: PanelKey[]): Target | null {
    const gap = between(x, y, keys)
    if (gap) return gap
    const sec = [...(host.value?.querySelectorAll<HTMLElement>('section[data-k]') ?? [])].find((s) => inside(s.getBoundingClientRect(), x, y))
    if (!sec) return null
    const r = sec.getBoundingClientRect()
    const sib = sec.dataset.k as PanelKey
    const side = dropSide(x - r.left, y - r.top, r.width, r.height)
    const tabEls = [...sec.querySelectorAll<HTMLElement>('.mi-tabwrap')]
    const tabs = tabEls.length ? tabEls.map((e) => e.dataset.tab as PanelKey) : [sib]
    // o próprio grupo só aceita reordenar as abas (soltar na barra de abas)
    if (keys.some((k) => tabs.includes(k)) && !(side === 'tab' && tabs.length > 1)) return null
    if (side !== 'tab') {
      const half = (v: number) => v / 2
      const box = {
        left: { left: r.left, top: r.top, width: half(r.width), height: r.height },
        right: { left: r.left + half(r.width), top: r.top, width: half(r.width), height: r.height },
        top: { left: r.left, top: r.top, width: r.width, height: half(r.height) },
        bottom: { left: r.left, top: r.top + half(r.height), width: r.width, height: half(r.height) },
      }[side]
      return { kind: 'panel', sib, side, box, label: t(LABELS[side]) }
    }
    const header = sec.querySelector<HTMLElement>('.mi-ph')
    const box = boxOf((header ?? sec).getBoundingClientRect())
    let index: number
    let line: { x: number; top: number; height: number }
    if (tabEls.length) {
      const rects = tabEls.map((e) => e.getBoundingClientRect())
      index = rects.filter((q) => x > q.left + q.width / 2).length
      const ref = rects[Math.min(index, rects.length - 1)]!
      line = { x: index < rects.length ? ref.left - 2 : ref.right + 2, top: ref.top, height: ref.height }
    } else {
      const title = header?.querySelector<HTMLElement>('h2')?.getBoundingClientRect()
      const icon = header?.firstElementChild?.getBoundingClientRect()
      index = title && x > title.left + title.width / 2 ? 1 : 0
      const q = (index ? title : icon) ?? r
      line = { x: index ? q.right + 4 : q.left - 4, top: box.top + 4, height: box.height - 8 }
    }
    return { kind: 'panel', sib, side, index, box, label: '', line }
  }

  function start(keys: PanelKey[], e: PointerEvent) {
    if (e.button !== 0) return
    const origin = { x: e.clientX, y: e.clientY }
    let active = false

    const move = (ev: PointerEvent) => {
      if (!active && Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) < THRESHOLD) return
      active = true
      dragging.value = true
      const base = host.value?.getBoundingClientRect()
      const t = targetAt(ev.clientX, ev.clientY, keys)
      if (!t || !base) {
        hint.value = null
        return
      }
      hint.value = {
        left: t.box.left - base.left,
        top: t.box.top - base.top,
        width: t.box.width,
        height: t.box.height,
        label: t.label,
        line: t.kind === 'panel' && t.line ? { left: t.line.x - base.left - 1, top: t.line.top - base.top, height: t.line.height } : undefined,
      }
    }

    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      const t = active ? targetAt(ev.clientX, ev.clientY, keys) : null
      hint.value = null
      dragging.value = false
      if (!t) return
      if (t.kind === 'between') layout.moveBetweenPanels(keys, t.before, t.after)
      else layout.move(keys, t.sib, t.side, t.index)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return { hint, dragging, start }
}
