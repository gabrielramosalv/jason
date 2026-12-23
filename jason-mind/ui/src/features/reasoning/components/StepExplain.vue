<script setup lang="ts">
import { computed } from 'vue'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import type { Plan } from '@/features/inspector/types/state.types'
import { STEP_CONCEPT } from '../domain/step-catalog'
import type { StepInfo } from '../domain/step-catalog'
import type { StepChip } from '../domain/step-chips'
import ExplainCard from './ExplainCard.vue'

/** O cartão que aparece ao passar o mouse num chip que faz parte de uma escolha: por que ele foi ou não escolhido, ao lado do chip. */
const props = defineProps<{ chip: StepChip; info: StepInfo; plans?: ReadonlyMap<string, Plan> }>()
const concept = computed(() => STEP_CONCEPT[props.info.step] ?? 'plan')
</script>

<template>
  <section class="mi-panel mi-card mi-gpop mi-gpop-wide" :aria-label="$t('reasoning.stepExplanation', { title: info.title })">
    <div class="mi-ph">
      <span style="color: var(--text); display: inline-grid; margin-left: var(--sp-8)"><Icon :name="CONCEPT_ICON[concept]" /></span>
      <h2>{{ info.title }}</h2>
    </div>
    <div class="mi-gpop-body">
      <ExplainCard :chip="chip" :step="info" :plans="plans" />
    </div>
  </section>
</template>
