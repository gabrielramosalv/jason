<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/** A janela Life cycle: a história de um item, um acontecimento por linha. */
const ENTRIES: { icon: IconName; text: string; by?: string; cycle: number; selected?: boolean }[] = [
  { icon: 'int-queue', text: 'Back in the queue of running intentions', by: '+!next_step(0,0)', cycle: 16341 },
  { icon: 'int-selected', text: 'Selected to run in this cycle', cycle: 16342, selected: true },
  { icon: 'int-waiting', text: 'Waiting for an event to be handled', by: '+!next_step(0,0)', cycle: 16342 },
]
</script>

<template>
  <div class="mi-panel mi-card" style="overflow: hidden">
    <div class="mi-ph">
      <span style="display: inline-grid"><Icon name="cycle" /></span>
      <h2>Life cycle</h2>
      <span style="margin-left: auto; display: inline-flex; gap: 14px; margin-right: 10px"><Icon name="first" /><Icon name="previous" /><Icon name="next" /><Icon name="last" /><Icon name="close" /></span>
    </div>
    <div style="display: flex; justify-content: center; padding: 6px; border-bottom: 1px solid var(--bd-card)"><EntityChip type="intention" label="Intention" :id-badge="128" static /></div>
    <div v-for="e in ENTRIES" :key="e.text" style="display: flex; gap: 14px; padding: 12px" :style="e.selected ? { background: 'var(--sel-code)' } : undefined">
      <span style="color: var(--c-8a8f99)"><Icon :name="e.icon" /></span>
      <div class="mi-lbody">
        <span style="font-size: calc(12.8px * var(--font-scale, 1))">{{ e.text }}</span>
        <span v-if="e.by" style="display: inline-flex; align-items: center; gap: 6px; color: var(--c-8a8f99)">by <EntityChip type="intendedMeans" :label="e.by" icon static /></span>
        <span style="color: var(--c-8a8f99); display: inline-flex; align-items: center; gap: 4px">in <Icon name="cycle" />{{ e.cycle }}</span>
      </div>
    </div>
  </div>
</template>
