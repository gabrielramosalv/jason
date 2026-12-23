<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import { t } from '@/shared/i18n'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/** A janela Life cycle: a história de um item, um acontecimento por linha. */
const ENTRIES: { icon: IconName; readonly text: string; by?: string; cycle: number; selected?: boolean }[] = [
  { icon: 'int-queue', get text() { return t('feedbackPreview.queued') }, by: '+!next_step(0,0)', cycle: 16341 },
  { icon: 'int-selected', get text() { return t('feedbackPreview.selected') }, cycle: 16342, selected: true },
  { icon: 'int-waiting', get text() { return t('feedbackPreview.waiting') }, by: '+!next_step(0,0)', cycle: 16342 },
]
</script>

<template>
  <div class="mi-panel mi-card" style="overflow: hidden">
    <div class="mi-ph">
      <span style="display: inline-grid"><Icon name="cycle" /></span>
      <h2>{{ $t('lifeWindow.title') }}</h2>
      <span style="margin-left: auto; display: inline-flex; gap: var(--sp-16); margin-right: var(--sp-12)"><Icon name="first" /><Icon name="previous" /><Icon name="next" /><Icon name="last" /><Icon name="close" /></span>
    </div>
    <div style="display: flex; justify-content: center; padding: var(--sp-8); border-bottom: 1px solid var(--bd)"><EntityChip type="intention" label="Intention" :id-badge="128" static /></div>
    <div v-for="e in ENTRIES" :key="e.icon + e.cycle" style="display: flex; gap: var(--sp-16); padding: var(--sp-12)" :style="e.selected ? { background: 'var(--sel-code)' } : undefined">
      <span style="color: var(--text-muted)"><Icon :name="e.icon" /></span>
      <div class="mi-lbody">
        <span style="font-size: var(--fs-body)">{{ e.text }}</span>
        <span v-if="e.by" style="display: inline-flex; align-items: center; gap: var(--sp-8); color: var(--text-muted)">{{ $t('lifeWindow.by') }} <EntityChip type="intendedMeans" :label="e.by" icon static /></span>
        <span style="color: var(--text-muted); display: inline-flex; align-items: center; gap: var(--sp-4)">{{ $t('lifeWindow.in') }} <Icon name="cycle" />{{ e.cycle }}</span>
      </div>
    </div>
  </div>
</template>
