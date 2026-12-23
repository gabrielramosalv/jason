<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@xyflow/vue'
import type { NodeProps } from '@xyflow/vue'
import { SHOW_MORE_STEP } from '../domain/reasoning-graph'
import type { GraphMoreNode } from '../domain/reasoning-graph'

/** O chip "Show more" de uma etapa de seleção: cada clique mostra mais 3 opções, até aparecerem todas. */
const props = defineProps<NodeProps>()
const node = computed(() => props.data.node as GraphMoreNode)
const next = computed(() => Math.min(SHOW_MORE_STEP, node.value.hidden))
</script>

<template>
  <div class="mi-gnode" :style="{ width: `${node.width}px` }">
    <Handle id="l" type="target" :position="Position.Left" class="mi-ghandle" />
    <button type="button" class="mi-tchip mi-tchip-flow mi-gmore" :title="$t('reasoning.showMoreTitle', { shown: next, count: node.hidden })">{{ $t('reasoning.showMore', { count: node.hidden }) }}</button>
    <Handle id="r" type="source" :position="Position.Right" class="mi-ghandle" />
  </div>
</template>
