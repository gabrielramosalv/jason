<script setup lang="ts">
import DialogHeader from '@/shared/components/DialogHeader.vue'
import { onBeforeUnmount, onMounted } from 'vue'
import { formatBytes } from '@/shared/domain/entities'
import { formatNumber } from '@/shared/i18n'
import { Icon } from '@/shared/ui'
import { useMetricsStore } from '@/stores/metrics.store'
import { useUiStore } from '@/stores/ui.store'

/** Métricas do processo e dos agentes: o uso da memória, o histórico retido por agente e o custo da captura. */
const ui = useUiStore()
const store = useMetricsStore()
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') ui.popover = null
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div style="position: absolute; inset: 0; z-index: calc(var(--z-dialog) - 1)" @click="ui.popover = null" />
  <div role="dialog" :aria-label="$t('header.usage')" class="mi-dialog mi-settings" style="right: 44px; top: 6px">
    <DialogHeader :title="$t('header.usage')" @close="ui.popover = null" />
    <div class="mi-setbody" style="padding-top: var(--sp-8)">
      <section v-if="store.metrics" class="mi-setsec" style="border-top: none; margin-top: 0; padding-top: 0; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8)">
        <div class="mi-meter" role="progressbar" :aria-valuenow="store.heapPercent" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${store.heapPercent}%` }" /></div>
        <div class="mi-muted">{{ $t('metrics.memory', { used: formatBytes(store.metrics.heapUsedBytes), max: formatBytes(store.metrics.heapMaxBytes), percent: store.heapPercent }) }}</div>
        </div>
        <div v-if="store.metrics.agents.length" style="display: flex; flex-direction: column; gap: var(--sp-16)">
        <div v-for="m in store.metrics.agents" :key="m.name" style="display: flex; flex-direction: column; gap: var(--sp-2); font-variant-numeric: tabular-nums" :title="$t('metrics.entities', { entities: m.entities, entries: m.timelineEntries, effects: m.effects, size: formatBytes(m.estimatedHistoryBytes) })">
          <div style="display: flex; align-items: baseline; gap: var(--sp-8)">
            <span>{{ m.name }}</span>
            <span class="mi-muted">{{ $t('metrics.cycles', { count: formatNumber(m.retainedCycles) }) }}</span>
          </div>
          <div class="mi-muted" style="display: flex; gap: var(--sp-8)">
            <span>{{ $t('metrics.perCycle', { size: m.retainedCycles ? formatBytes(Math.round(m.estimatedHistoryBytes / m.retainedCycles)) : '—' }) }}</span>
            <span>{{ $t('metrics.delay', { micros: formatNumber(Math.round(m.meanCaptureMicros)) }) }}</span>
          </div>
        </div>
        </div>
        <div class="mi-muted" style="line-height: var(--lh-body); padding-top: var(--sp-4)">{{ $t('metrics.note') }}</div>
      </section>
      <p v-else class="mi-muted" role="status">{{ $t('metrics.loading') }}</p>
    </div>
  </div>
</template>
