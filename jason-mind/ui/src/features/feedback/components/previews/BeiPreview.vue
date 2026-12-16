<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import PreviewPanel from './PreviewPanel.vue'
</script>

<template>
  <div style="display: grid; grid-template-columns: 1.1fr 1fr; gap: 6px">
    <PreviewPanel :tabs="[{ icon: 'intention', label: 'Intentions', count: 1 }, { icon: 'event', label: 'Events', count: 2 }]">
      <div class="mi-sechead"><Icon name="int-executing" /><span>Executing</span><span class="mi-count">1</span></div>
      <div style="padding: 0 12px; display: flex; flex-direction: column; align-items: flex-start; gap: 6px">
        <EntityChip type="intention" label="Intention" icon :id-badge="128" static />
        <span style="margin-left: 16px"><EntityChip type="intendedMeans" label="+!next_step(16,16)" icon :id-badge="131" static /></span>
        <span style="margin-left: 16px"><EntityChip type="goal" label="+!around(16,16)" icon :id-badge="129" static /></span>
      </div>
    </PreviewPanel>
    <PreviewPanel :tabs="[{ icon: 'belief', label: 'Beliefs' }]">
      <div class="mi-sechead"><Icon name="filter-notes" /><span>Mental notes</span><span class="mi-count">3</span></div>
      <div class="mi-chips" style="padding: 0 12px">
        <EntityChip type="belief" label="last_dir(right)" change="new" static />
        <EntityChip type="belief" label="free" static />
        <EntityChip type="belief" label="last_checked(4,5)" static />
      </div>
      <div class="mi-sechead"><Icon name="filter-messages" /><span>Messages</span><span class="mi-count">2</span></div>
      <div class="mi-chips" style="padding: 0 12px">
        <EntityChip type="belief" label="picked(gold(34,34))" static />
        <EntityChip type="belief" label="gold(20,21)" static />
      </div>
    </PreviewPanel>
  </div>
</template>
