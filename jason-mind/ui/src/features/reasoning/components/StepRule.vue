<script setup lang="ts">
import { computed } from 'vue'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import { STEP_CONCEPT } from '../domain/step-catalog'
import type { GraphStepNode } from '../domain/reasoning-graph'

/** O cartão que aparece ao passar o mouse numa etapa: o que ela faz no ciclo, num painel flutuante como os outros. */
const props = defineProps<{ node: GraphStepNode }>()
const concept = computed(() => STEP_CONCEPT[props.node.step.step] ?? 'plan')
</script>

<template>
  <section class="mi-panel mi-card mi-gpop" :aria-label="node.title">
    <div class="mi-ph">
      <span style="color: var(--c-1f2329, #1c2024); display: inline-grid; margin-left: var(--sp-8)"><Icon :name="CONCEPT_ICON[concept]" /></span>
      <h2>{{ node.title }}</h2>
    </div>
    <div class="mi-gpop-body">
      <span style="font-size: calc(11.5px * var(--font-scale, 1)); color: var(--c-8a8f99)">Rule of this step</span>
      <span style="font-size: calc(12.5px * var(--font-scale, 1)); line-height: 1.45; color: var(--c-5b5f6b)">{{ node.info.rule }}</span>
    </div>
  </section>
</template>
