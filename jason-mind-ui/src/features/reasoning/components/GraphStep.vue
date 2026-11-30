<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@xyflow/vue'
import type { NodeProps } from '@xyflow/vue'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import { STEP_CONCEPT } from '../domain/step-catalog'
import type { GraphStepNode } from '../domain/reasoning-graph'

/** O nó de um passo do ciclo: o que ele usou chega pela esquerda e o que ele fez sai pela direita. */
const props = defineProps<NodeProps>()
const node = computed(() => props.data.node as GraphStepNode)
const concept = computed(() => STEP_CONCEPT[node.value.step.step] ?? 'plan')
const flow = computed(() => (props.data.flow as string | null) ?? null)
</script>

<template>
  <div class="mi-gnode" :class="flow && `mi-gflow-${flow}`" :style="{ width: `${node.width}px` }">
    <Handle id="l" type="target" :position="Position.Left" class="mi-ghandle" />
    <span class="mi-gstep" :title="node.title"><Icon :name="CONCEPT_ICON[concept]" />{{ node.title }}</span>
    <Handle id="r" type="source" :position="Position.Right" class="mi-ghandle" />
    <Handle id="b" type="source" :position="Position.Bottom" class="mi-ghandle mi-ghandle-trunk" />
  </div>
</template>
