<script setup lang="ts">
import Count from '@/shared/components/Count.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import PreviewPanel from './PreviewPanel.vue'
</script>

<template>
  <div style="display: grid; grid-template-columns: 1.1fr 1fr; gap: var(--sp-8)">
    <PreviewPanel :tabs="[{ icon: 'intention', label: $t('panel.int'), count: 1 }, { icon: 'event', label: $t('panel.ev'), count: 2 }]">
      <div class="mi-sechead"><Icon name="int-executing" /><span>{{ $t('inspector.int.executing') }}</span><Count>1</Count></div>
      <div style="padding: 0 var(--sp-12); display: flex; flex-direction: column; align-items: flex-start; gap: var(--sp-8)">
        <EntityChip type="intention" label="Intention" icon :id-badge="128" static />
        <span style="margin-left: var(--sp-16)"><EntityChip type="intendedMeans" label="+!next_step(16,16)" icon :id-badge="131" static /></span>
        <span style="margin-left: var(--sp-16)"><EntityChip type="goal" label="+!around(16,16)" icon :id-badge="129" static /></span>
      </div>
    </PreviewPanel>
    <PreviewPanel :tabs="[{ icon: 'belief', label: 'Beliefs' }]">
      <div class="mi-sechead"><Icon name="filter-notes" /><span>{{ $t('inspector.notes') }}</span><Count>3</Count></div>
      <div class="mi-chips" style="padding: 0 var(--sp-12)">
        <EntityChip type="belief" label="last_dir(right)" change="new" static />
        <EntityChip type="belief" label="free" static />
        <EntityChip type="belief" label="last_checked(4,5)" static />
      </div>
      <div class="mi-sechead"><Icon name="filter-messages" /><span>{{ $t('inspector.messages') }}</span><Count>2</Count></div>
      <div class="mi-chips" style="padding: 0 var(--sp-12)">
        <EntityChip type="belief" label="picked(gold(34,34))" static />
        <EntityChip type="belief" label="gold(20,21)" static />
      </div>
    </PreviewPanel>
  </div>
</template>
