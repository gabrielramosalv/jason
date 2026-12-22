<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { PanelKey } from '@/features/layout/domain/dock-tree'
import { Icon } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import { chapterOf } from '../domain/tour-steps'
import type { TourAction } from '../domain/tour-steps'

/** Tutorial guiado: escurece a tela, destaca um elemento por vez e explica numa janela ao lado (← →, Esc). */
const ui = useUiStore()
const layout = useLayoutStore()
const session = useSessionStore()
const lifecycle = useLifecycleStore()

const run = computed(() => ui.tour!)
const chapter = computed(() => chapterOf(run.value.chapter))
const index = computed(() => run.value.step)
const steps = computed(() => chapter.value.steps)
const step = computed(() => steps.value[Math.min(index.value, steps.value.length - 1)]!)
const rect = ref<{ left: number; top: number; width: number; height: number } | null>(null)
const card = ref<HTMLElement | null>(null)
const cardPos = ref({ left: 20, top: 20 })

/** Executa a ação e diz se ela mudou a tela de visão ou de agente, o que pede um instante para a tela se refazer. */
function act(action: TourAction): boolean {
  const at = action.indexOf(':')
  const kind = action.slice(0, at)
  const arg = action.slice(at + 1)
  if (kind === 'view' && arg === 'agents') {
    const changed = !session.allAgents
    session.openAllAgents()
    return changed
  }
  if (kind === 'view') {
    const changed = session.allAgents || layout.view !== arg
    if (session.allAgents && session.selectedAgent) session.openAgent(session.selectedAgent)
    layout.view = arg as 'cycle' | 'timeline'
    return changed
  }
  if (kind === 'agent') {
    if (!session.allAgents && session.selectedAgent) return false
    const first = session.selectedAgent ?? session.agents[0]?.name
    if (first) session.openAgent(first)
    return true
  }
  if (kind === 'legend') ui.legend = true
  else if (kind === 'search') ui.searchOpen = true
  else if (kind === 'show') layout.show(arg as PanelKey)
  else if (kind === 'tab') layout.activate(arg as PanelKey)
  else if (kind === 'settings') ui.openSettings(arg)
  else if (kind === 'click') document.querySelector<HTMLElement>(arg)?.click()
  return false
}

function pause(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Cada passo começa de uma tela limpa: sem janela de configurações, busca nem Life cycle abertos pelo passo anterior. */
async function prepare() {
  const wants = step.value.ensure
  if (!wants.some((a) => a.startsWith('settings:'))) ui.popover = null
  if (!wants.includes('search:open')) ui.searchOpen = false
  ui.legend = false
  if (!wants.some((a) => a.startsWith('click:'))) lifecycle.closeAll()
  for (const action of wants) {
    const changed = act(action)
    await nextTick()
    if (changed) await pause(250)
  }
}

function union(selector: string, first: boolean): { left: number; top: number; right: number; bottom: number } | null {
  let els = [...document.querySelectorAll<HTMLElement>(selector)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed')
  if (first) {
    const inView = els.filter((e) => {
      const x = e.getBoundingClientRect()
      return x.top >= 0 && x.bottom <= window.innerHeight
    })
    els = (inView.length ? inView : els).slice(0, 1)
  }
  if (!els.length) return null
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity
  for (const e of els) {
    const x = e.getBoundingClientRect()
    l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom)
  }
  return { left: l, top: t, right: r, bottom: b }
}

async function place() {
  const s = step.value
  await prepare()
  await pause(150)
  const box = union(s.target, !!s.first)
  rect.value = box ? { left: box.left - 4, top: box.top - 4, width: box.right - box.left + 8, height: box.bottom - box.top + 8 } : null
  await nextTick()
  const w = Math.min(320, window.innerWidth - 24)
  const h = card.value?.offsetHeight ?? 200
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (!box || s.side === 'center') cardPos.value = { left: (vw - w) / 2, top: (vh - h) / 2 }
  else {
    const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max)
    const pos = {
      bottom: { left: box.left, top: box.bottom + 14 },
      top: { left: box.left, top: box.top - h - 14 },
      right: { left: box.right + 14, top: box.top },
      left: { left: box.left - w - 14, top: box.top },
    }[s.side]
    cardPos.value = { left: clamp(pos.left, 12, vw - w - 12), top: clamp(pos.top, 12, vh - h - 12) }
  }
}

function go(i: number) {
  if (i < 0) return
  if (i >= steps.value.length) close()
  else run.value.step = i
}
function close() {
  ui.tour = null
}
function chapters() {
  ui.tour = null
  ui.openTourMenu()
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
  else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') go(index.value + 1)
  else if (e.key === 'ArrowLeft') go(index.value - 1)
  else return
  e.preventDefault()
  e.stopPropagation()
}

watch([() => run.value.chapter, index], place)
onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', place)
  void place()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  window.removeEventListener('resize', place)
  ui.popover = ui.popover === 'settings' ? null : ui.popover
  ui.searchOpen = false
  ui.legend = false
  lifecycle.closeAll()
})
</script>

<template>
  <div data-tut="blocker" style="position: fixed; inset: 0; z-index: 1000; cursor: default" />
  <div
    data-tut="spot"
    aria-hidden="true"
    class="mi-spot"
    :style="rect ? { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` } : { left: '50%', top: '50%', width: '0px', height: '0px' }"
  />
  <div ref="card" data-tut="card" role="dialog" aria-label="Tutorial" class="mi-tutcard" :style="{ left: `${cardPos.left}px`, top: `${cardPos.top}px` }">
    <div class="mi-ph"><h2 style="color: var(--accent)">{{ chapter.title }}</h2><button type="button" class="mi-btn mi-icon" title="Close tutorial" aria-label="Close tutorial" style="margin-left: auto; border-color: transparent; color: var(--c-8a8f99)" @click="close"><Icon name="close" /></button></div>
    <div style="display: flex; flex-direction: column; gap: var(--sp-8); padding: 0 var(--sp-12) var(--sp-12)">
      <div style="font-size: calc(14px * var(--font-scale, 1)); font-weight: 600">{{ step.title }}</div>
      <div style="font-size: calc(12.5px * var(--font-scale, 1)); line-height: 1.55; color: var(--c-5b5f6b)">{{ step.text }}</div>
      <div style="height: 3px; border-radius: 2px; background: var(--ov-08); overflow: hidden; margin-top: var(--sp-4)"><div :style="{ height: '100%', width: `${((index + 1) / steps.length) * 100}%`, background: 'var(--accent)', transition: 'width .28s ease' }" /></div>
      <div style="display: flex; align-items: center; gap: var(--sp-8)">
        <span style="flex: 1; font-size: calc(11.5px * var(--font-scale, 1)); color: var(--c-8a8f99); font-variant-numeric: tabular-nums">{{ index + 1 }} of {{ steps.length }}</span>
        <button type="button" class="mi-btn" @click="chapters">Chapters</button>
        <button type="button" class="mi-btn" :disabled="index === 0" :style="{ opacity: index === 0 ? 0.4 : 1 }" @click="go(index - 1)">Back</button>
        <button type="button" class="mi-btn" style="background: var(--btn-primary-bg); border-color: var(--btn-primary-bg); color: var(--btn-primary-fg)" @click="go(index + 1)">{{ index === steps.length - 1 ? 'Done' : 'Next' }}</button>
      </div>
    </div>
  </div>
</template>
