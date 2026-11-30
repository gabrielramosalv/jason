import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Metrics } from '@/features/settings/types/settings.types'

/** As métricas do processo: o anel do cabeçalho e o popover de métricas leem daqui; quem lê a API é o botão do cabeçalho. */
export const useMetricsStore = defineStore('metrics', () => {
  const metrics = ref<Metrics | null>(null)
  /** O uso da memória (heap) do processo, de 0 a 100. */
  const heapPercent = computed(() => (metrics.value && metrics.value.heapMaxBytes > 0 ? Math.round((metrics.value.heapUsedBytes / metrics.value.heapMaxBytes) * 100) : 0))
  return { metrics, heapPercent }
})
