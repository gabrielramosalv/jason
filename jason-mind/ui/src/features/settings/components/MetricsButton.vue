<script setup lang="ts">
import { RingButton } from '@/shared/ui'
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

</script>

<template>
  <RingButton :percent="store.heapPercent" :title="store.metrics ? $t('header.usagePercent', { percent: store.heapPercent }) : $t('header.usage')" :label="$t('header.usage')" data-tour="usage" @click="novelty.markSeen('usage'); ui.toggle('metrics')">
    <span v-if="novelty.isNew('usage')" class="mi-newdot" aria-hidden="true" :title="$t('common.new')" />
  </RingButton>
</template>
