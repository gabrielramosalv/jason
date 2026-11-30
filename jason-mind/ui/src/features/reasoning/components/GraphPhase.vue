<script setup lang="ts">
import { computed } from 'vue'
import type { NodeProps } from '@xyflow/vue'
import { Icon } from '@/shared/ui'
import { PHASES } from '../domain/step-catalog'
import type { PhaseBand } from '../domain/graph-layout'

/** O fundo de uma fase do ciclo (Sense, Deliberate ou Act): título e ícone no alto, divisor tracejado à esquerda. */
const props = defineProps<NodeProps>()
const band = computed(() => props.data.band as PhaseBand)
const info = computed(() => PHASES.find((p) => p.phase === band.value.phase) ?? PHASES[1]!)
</script>

<template>
  <div class="mi-gphase" :class="band.last && 'mi-gphase-last'">
    <header class="mi-gphasehead"><Icon :name="info.icon" />{{ info.title }}</header>
  </div>
</template>
