<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { formatBytes } from '@/shared/domain/entities'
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
  <div style="position: absolute; inset: 0; z-index: 40" @click="ui.popover = null" />
  <div role="dialog" aria-label="Usage" class="mi-dialog mi-settings" style="right: 44px; top: 6px">
    <div class="mi-ph"><h2 style="display: inline-flex; align-items: center; gap: var(--sp-4)">Usage</h2><button type="button" class="mi-btn mi-icon" title="Close" aria-label="Close" style="margin-left: auto; border-color: transparent; color: var(--text-muted)" @click="ui.popover = null"><Icon name="close" /></button></div>
    <div class="mi-setbody" style="padding-top: var(--sp-8)">
      <section v-if="store.metrics" class="mi-setsec" style="border-top: none; margin-top: 0; padding-top: 0; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8)">
        <div class="mi-meter" role="progressbar" :aria-valuenow="store.heapPercent" aria-valuemin="0" aria-valuemax="100"><span :style="{ width: `${store.heapPercent}%` }" /></div>
        <div class="mi-muted">Memory {{ formatBytes(store.metrics.heapUsedBytes) }} of {{ formatBytes(store.metrics.heapMaxBytes) }} ({{ store.heapPercent }}%): the whole process, mixing Mind, Jason and the user application.</div>
        </div>
        <div v-if="store.metrics.agents.length" style="display: flex; flex-direction: column; gap: var(--sp-16)">
        <div v-for="m in store.metrics.agents" :key="m.name" style="display: flex; flex-direction: column; gap: var(--sp-2); font-variant-numeric: tabular-nums" :title="`${m.entities} entities · ${m.timelineEntries} entries · ${m.effects} effects · ≈ ${formatBytes(m.estimatedHistoryBytes)} in total`">
          <div style="display: flex; align-items: baseline; gap: var(--sp-8)">
            <span>{{ m.name }}</span>
            <span class="mi-muted">{{ m.retainedCycles.toLocaleString('en-US') }} cycles</span>
          </div>
          <div class="mi-muted" style="display: flex; gap: var(--sp-8)">
            <span>Memory per cycle: ≈ {{ m.retainedCycles ? formatBytes(Math.round(m.estimatedHistoryBytes / m.retainedCycles)) : '—' }}</span>
            <span>Delay: {{ m.meanCaptureMicros.toFixed(0) }} µs</span>
          </div>
        </div>
        </div>
        <div class="mi-muted" style="line-height: 1.45; padding-top: var(--sp-4)">The capture time is the delay the inspector imposes on the agent per cycle (mean of the last 100).</div>
      </section>
      <p v-else class="mi-muted" role="status">Loading usage…</p>
    </div>
  </div>
</template>
