<script setup lang="ts">
import { computed } from 'vue'
import { settingsService } from '../services/settings.service'
import { usePolling } from '@/shared/composables/usePolling'
import { useMetricsStore } from '@/stores/metrics.store'
import { useNoveltyStore } from '@/stores/novelty.store'
import { useUiStore } from '@/stores/ui.store'

/** O botão de uso do cabeçalho: um anel que mostra o uso da memória; o clique abre o popover de métricas. */
const ui = useUiStore()
const store = useMetricsStore()
const novelty = useNoveltyStore()

usePolling(async () => {
  const res = await settingsService.metrics()
  store.metrics = res.data
}, 5000)

const R = 7
const C = 2 * Math.PI * R
const offset = computed(() => C * (1 - Math.min(100, store.heapPercent) / 100))
/** A cor do arco: normal, atenção a partir de 75% e perigo a partir de 90%. */
const color = computed(() => (store.heapPercent >= 90 ? '#e24b4a' : store.heapPercent >= 75 ? '#ef9f27' : 'var(--c-8a8f99)'))
</script>

<template>
  <button type="button" class="hd-btn" :title="store.metrics ? `Usage: ${store.heapPercent}% of memory` : 'Usage'" aria-label="Usage" aria-haspopup="dialog" data-tour="usage" style="position: relative" @click="novelty.markSeen('usage'); ui.toggle('metrics')">
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" :r="R" fill="none" stroke="var(--ov-08, rgba(255,255,255,.14))" stroke-width="2" />
      <circle cx="9" cy="9" :r="R" fill="none" :stroke="color" stroke-width="2" stroke-linecap="round" :stroke-dasharray="C" :stroke-dashoffset="offset" transform="rotate(-90 9 9)" style="transition: stroke-dashoffset 0.4s" />
    </svg>
    <span v-if="novelty.isNew('usage')" class="mi-newdot" aria-hidden="true" title="New" />
  </button>
</template>
