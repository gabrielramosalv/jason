<script setup lang="ts">
import DialogHeader from '@/shared/components/DialogHeader.vue'
import { Icon } from '@/shared/ui'
import type { Plan } from '@/features/inspector/types/state.types'
import type { StepInfo } from '../domain/step-catalog'
import type { StepChip } from '../domain/step-chips'
import ExplainCard from './ExplainCard.vue'

/** Cartão de explicação de um chip numa janela: o status (escolhido ou não), o porquê e, num plano, cada termo do contexto. */
defineProps<{ chip: StepChip; step: StepInfo; plans?: ReadonlyMap<string, Plan>; anchor: { left: number; bottom: number; maxHeight: number } }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Teleport to=".mi-root">
    <div style="position: fixed; inset: 0; z-index: calc(var(--z-dialog) - 1)" @click="emit('close')" />
    <div role="dialog" :aria-label="$t('reasoning.explanation')" class="mi-dialog" :data-theme-root="true" :style="{ position: 'fixed', zIndex: 'var(--z-dialog)', left: `${anchor.left}px`, bottom: `${anchor.bottom}px`, width: '360px', maxHeight: `${anchor.maxHeight}px` }">
      <DialogHeader :title="step.title" @close="emit('close')" />
      <div style="flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 0 var(--sp-12) var(--sp-12)">
        <ExplainCard :chip="chip" :step="step" :plans="plans" />
      </div>
    </div>
  </Teleport>
</template>
