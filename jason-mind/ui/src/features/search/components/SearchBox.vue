<script setup lang="ts">
import { reactive, watch } from 'vue'
import { t } from '@/shared/i18n'
import { storeToRefs } from 'pinia'
import { CONCEPT_COLORS } from '@/shared/domain/entities'
import { Icon, TextField, IconButton } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useSearchStore } from '@/stores/search.store'
import { useSessionStore } from '@/stores/session.store'
import type { SearchType } from '../types/search.types'

/** Caixa flutuante de busca nos ciclos: texto, tipos de entidade, resultados e navegação entre eles. */
const emit = defineEmits<{ close: [] }>()
const search = useSearchStore()
const session = useSessionStore()
const { query, hits, total, index, active, types, mode, onlyHits } = storeToRefs(search)

const pos = reactive({ x: 12, y: 12, dragging: false })
const DEBOUNCE_MS = 250
let timer: ReturnType<typeof setTimeout> | null = null

/** Espera 250 ms depois da última tecla antes de buscar [D-022]. */
function onInput(value: string) {
  query.value = value
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void search.run(), DEBOUNCE_MS)
}
watch(() => session.selectedAgent, () => search.clear())

const FILTERS: { type: SearchType; title: string; icon: IconName }[] = [
  { type: 'intention', get title() { return t('search.intention') }, icon: 'intention' },
  { type: 'belief', get title() { return t('search.belief') }, icon: 'belief' },
  { type: 'message', get title() { return t('search.message') }, icon: 'message' },
  { type: 'event', get title() { return t('search.event') }, icon: 'event' },
]

function startDrag(e: PointerEvent) {
  if ((e.target as HTMLElement).closest('button, input')) return
  const o = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
  pos.dragging = true
  const move = (ev: PointerEvent) => {
    pos.x = Math.max(0, o.x + ev.clientX - o.px)
    pos.y = Math.max(0, o.y + ev.clientY - o.py)
  }
  const up = () => {
    pos.dragging = false
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <div class="mi-zoombox" role="search" :aria-label="$t('search.cycles')" style="position: absolute; z-index: var(--z-sticky); opacity: 1; gap: var(--sp-4); padding: var(--sp-4) var(--sp-4) var(--sp-4) var(--sp-12)" :style="{ left: `${pos.x}px`, top: `${pos.y}px`, boxShadow: pos.dragging ? 'var(--shadow-dialog)' : 'var(--shadow-float)' }" @pointerdown="startDrag">
    <Icon name="search-small" />
    <span v-if="mode === 'deed'" class="mi-bchip" :title="query" :aria-label="$t('search.deedLabel')" :style="{ flex: '0 1 auto', minWidth: 0, maxWidth: '520px', margin: '0 var(--sp-4)', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', background: CONCEPT_COLORS.action.bg, color: CONCEPT_COLORS.action.fg, whiteSpace: 'normal', overflowWrap: 'anywhere' }"><Icon name="chip-action" /><span style="min-width: 0">{{ query }}</span></span>
    <template v-else>
    <TextField bare :model-value="query" type="text" class="mi-tlq" :placeholder="$t('search.placeholder')" :aria-label="$t('search.cycles')" @update:model-value="onInput(String($event ?? ''))" @keydown.enter.exact.prevent="search.go(1)" @keydown.enter.shift.prevent="search.go(-1)" @keydown.esc="search.clear()" />
    </template>
    <button v-if="mode === 'deed'" type="button" class="mi-zbtn" :title="$t('search.deedTitle')" :aria-label="$t('search.deed')" aria-pressed="true" style="flex-shrink: 0; color: var(--text); background: var(--sel-bg)"><Icon name="chip-action" /></button>
    <template v-else>
    <button v-for="f in FILTERS" :key="f.type" type="button" class="mi-zbtn" :title="f.title" :aria-label="f.title" :aria-pressed="types.includes(f.type)" :style="{ flexShrink: 0, color: types.includes(f.type) ? 'var(--text)' : 'var(--text-muted)' }" @click="search.toggleType(f.type)"><Icon :name="f.icon" /></button>
    </template>
    <template v-if="active">
      <span style="padding: 0 var(--sp-4); font-size: var(--fs-small); color: var(--text-muted); white-space: nowrap; font-variant-numeric: tabular-nums" aria-live="polite">{{ $t('search.of', { index: hits.length ? index + 1 : 0, total }) }}</span>
      <IconButton icon="result-previous" :label="$t('search.previous')" muted :disabled="!hits.length" style="flex-shrink: 0" @click="search.go(-1)" />
      <IconButton icon="result-next" :label="$t('search.next')" muted :disabled="!hits.length" style="flex-shrink: 0" @click="search.go(1)" />
      <IconButton icon="clear" :label="$t('search.clear')" muted style="flex-shrink: 0" @click="search.clear()" />
    </template>
    <button type="button" :class="['mi-zbtn', onlyHits && 'mi-zbtn-on']" :title="onlyHits ? $t('search.navigateAll') : $t('search.navigateMatches')" :aria-label="onlyHits ? $t('search.navigateAll') : $t('search.navigateMatches')" :aria-pressed="onlyHits" style="flex-shrink: 0" @click="onlyHits = !onlyHits"><Icon name="filter" /></button>
    <IconButton icon="minimize" :label="$t('search.minimize')" muted style="flex-shrink: 0" @click="search.clear(); emit('close')" />
  </div>
</template>
