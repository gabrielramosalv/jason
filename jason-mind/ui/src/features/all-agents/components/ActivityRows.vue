<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Curve } from '../domain/curves'

/**
 * Gráficos de atividade empilhados; `marker` é a fração do tempo em que o replay está. Com `seekable`, clicar ou
 * arrastar sobre eles pede outro momento, também como fração do tempo.
 */
const props = defineProps<{ rows: Curve[]; marker?: number | null; seekable?: boolean }>()
const emit = defineEmits<{ seek: [fraction: number] }>()

const open = ref(new Set<string>())
/** Com uma árvore aberta, as outras linhas ficam meio transparentes, para o foco ficar nela. */
const focused = computed(() => props.rows.some((r) => r.children?.length && open.value.has(r.name)))
function toggle(name: string) {
  const next = new Set(open.value)
  if (!next.delete(name)) next.add(name)
  open.value = next
}

function start(e: PointerEvent) {
  if (!props.seekable || e.button !== 0 || (e.target as HTMLElement).closest('button')) return
  e.preventDefault()
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
  if (!box.width) return
  const move = (ev: PointerEvent) => emit('seek', Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width)))
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  move(e)
}
</script>

<template>
  <div class="mi-rows" :class="{ 'mi-seekable': seekable }" @pointerdown="start">
    <template v-for="row in rows" :key="row.name">
      <div v-for="(line, depth) in [row, ...(open.has(row.name) ? (row.children ?? []) : [])]" :key="line.name" class="mi-row-chart" :class="{ 'mi-row-child': depth, 'mi-row-dim': focused && !open.has(row.name) }">
        <button v-if="!depth && row.children?.length" type="button" class="mi-row-name" :style="{ color: line.color }" :aria-expanded="open.has(row.name)" @click="toggle(row.name)">
          <svg width="10" height="10" viewBox="0 0 14 14" fill="none" aria-hidden="true" :style="{ transform: open.has(row.name) ? 'none' : 'rotate(-90deg)' }"><path d="M3.5 5.5L7 9l3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
          {{ line.name }}
        </button>
        <span v-else class="mi-row-name" :style="{ color: line.color }">{{ line.name }}</span>
        <svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true">
          <path :d="`${line.d} L 1000 40 L 0 40 Z`" :style="{ fill: line.color }" fill-opacity="0.18" />
          <path :d="line.d" fill="none" :style="{ stroke: line.color }" stroke-width="1.5" vector-effect="non-scaling-stroke" />
          <line v-if="marker != null" :x1="marker * 1000" :x2="marker * 1000" y1="0" y2="40" style="stroke: var(--c-1f2329)" stroke-width="1" vector-effect="non-scaling-stroke" />
        </svg>
      </div>
    </template>
  </div>
</template>

<style scoped>
.mi-seekable {
  cursor: ew-resize;
  touch-action: none;
  user-select: none;
}
.mi-row-chart {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--sp-2);
  margin-bottom: var(--sp-4);
}
.mi-row-chart > svg {
  display: block;
  width: 100%;
  height: 32px;
}
.mi-row-dim {
  opacity: 0.25;
}
.mi-row-child {
  padding-left: var(--sp-16);
}
.mi-row-child > svg {
  height: 24px;
}
.mi-row-name {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-4);
  min-height: 16px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  font-size: calc(11px * var(--font-scale, 1));
  line-height: 16px;
}
button.mi-row-name {
  cursor: pointer;
}
</style>
