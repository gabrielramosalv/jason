<script setup lang="ts">
import { Icon } from '@/shared/ui'
import PreviewPanel from './PreviewPanel.vue'

const LINES = [
  ['10:34:32.875', 63, "miner2's Quadrant is: 2"],
  ['10:34:32.893', 76, "miner3's Quadrant is: 3"],
  ['10:34:32.912', 87, "miner4's Quadrant is: 4"],
  ['10:34:37.976', 121, 'bid from miner2 for gold(15,20) is 35'],
  ['10:34:37.988', 122, 'bid from miner1 for gold(15,20) is 20'],
  ['10:34:37.994', 128, 'Gold gold(15,20) was allocated to miner1'],
  ['10:34:40.102', 214, 'in Q1 to 16x8'],
] as const
</script>

<template>
  <PreviewPanel :tabs="[{ icon: 'console', label: $t('panel.console') }, { icon: 'reasoning', label: $t('panel.reason') }, { icon: 'message', label: $t('panel.msgs') }]">
    <div style="font-size: var(--fs-body); padding: var(--sp-4)">
      <div v-for="l in LINES" :key="l[1]" class="mi-logrow">
        <span class="mi-logtime">{{ l[0] }}</span>
        <span style="color: var(--text-muted); min-width: 56px; display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="cycle" />{{ l[1] }}</span>
        <span>{{ l[2] }}</span>
      </div>
    </div>
  </PreviewPanel>
</template>
