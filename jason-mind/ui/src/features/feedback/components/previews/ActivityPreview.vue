<script setup lang="ts">
import ActivityRows from '@/features/all-agents/components/ActivityRows.vue'
import type { Curve } from '@/features/all-agents/domain/curves'
import { curvePath } from '@/features/all-agents/domain/curves'
import PreviewPanel from './PreviewPanel.vue'
import { AGENTS, agentColor } from './sample'

const values = (seed: number) => Array.from({ length: 40 }, (_, i) => 10 + Math.round(6 * Math.sin((i + seed) / 3) + 3 * Math.cos((i * seed) / 5)))
const ROWS: Curve[] = [{ name: 'All', color: 'var(--text-muted)', d: curvePath(values(2), 22) }, ...AGENTS.map((a, i) => ({ name: a.name, color: agentColor(a.hue), d: curvePath(values(i + 3), 22) }))]
</script>

<template>
  <PreviewPanel :tabs="[{ icon: 'event', label: $t('panel.activity') }]">
    <div style="padding: var(--sp-4) var(--sp-12)"><ActivityRows :rows="ROWS" :marker="0.72" /></div>
  </PreviewPanel>
</template>
