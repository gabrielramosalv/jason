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
  <PreviewPanel :tabs="[{ icon: 'console', label: 'Console' }, { icon: 'reasoning', label: 'Reasoning' }, { icon: 'message', label: 'Messages' }]">
    <div style="font-size: calc(12.8px * var(--font-scale, 1)); padding: 4px">
      <div v-for="l in LINES" :key="l[1]" class="mi-logrow">
        <span class="mi-logtime">{{ l[0] }}</span>
        <span style="color: var(--c-8a8f99); min-width: 56px; display: inline-flex; align-items: center; gap: 4px"><Icon name="cycle" />{{ l[1] }}</span>
        <span>{{ l[2] }}</span>
      </div>
    </div>
  </PreviewPanel>
</template>
