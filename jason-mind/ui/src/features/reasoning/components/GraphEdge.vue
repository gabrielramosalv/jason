<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/vue'
import type { EdgeProps } from '@xyflow/vue'
import ChangeBadge from '@/shared/components/ChangeBadge.vue'
import { LANE } from '../domain/graph-layout'
import type { EdgeBadge } from '../domain/reasoning-graph'

/** Uma linha, um verbo: o ícone no meio diz o que a origem fez ao destino, e o clique nele abre essa ocorrência no Life cycle. */
const props = defineProps<EdgeProps>()
const badge = computed(() => (props.data?.badge ?? null) as EdgeBadge | null)
const flow = computed(() => (props.data?.flow as string | null) ?? null)
/**
 * Três formas, conforme onde as pontas estão:
 * - `tree`: da etapa para o que ela fez na própria coluna: desce pelo tronco e entra no chip pela esquerda; os verbos ficam lado a lado no braço;
 * - `bracket`: entre dois chips da mesma coluna: sai pela direita de um e volta pela direita do outro, sem passar por baixo de ninguém;
 * - `curve`: entre colunas (ordem das etapas, causa, escolha): da direita de quem age para a esquerda do alvo.
 * Linhas entre o mesmo par de nós se afastam na vertical para não ficarem uma sobre a outra.
 */
const mode = computed(() => (props.data?.mode as 'tree' | 'bracket' | 'curve' | undefined) ?? 'curve')
const shift = computed(() => {
  if (mode.value === 'tree') return 0
  const count = Number(props.data?.count ?? 1)
  const index = Number(props.data?.index ?? 0)
  return (index - (count - 1) / 2) * 12
})
const geometry = computed<{ path: string; x: number; y: number }>(() => {
  const sx = props.sourceX
  const tx = props.targetX
  const sy = props.sourceY + shift.value
  const ty = props.targetY + shift.value
  if (mode.value === 'tree') {
    const r = Math.max(6, Math.min(16, ty - sy, tx - sx - 6))
    return { path: `M ${sx} ${sy} L ${sx} ${ty - r} C ${sx} ${ty - r * 0.4} ${sx + r * 0.4} ${ty} ${sx + r} ${ty} L ${tx} ${ty}`, x: sx, y: (sy + ty) / 2 }
  }
  if (mode.value === 'bracket') {
    const lane = Number(props.data?.lane ?? 0) * LANE
    // para a direita quando quem age está acima; para a esquerda quando está abaixo do que mexe
    const c = props.data?.side === 'left' ? Math.min(sx, tx) - 30 - lane : Math.max(sx, tx) + 30 + lane
    return { path: `M ${sx} ${sy} C ${c} ${sy} ${c} ${ty} ${tx} ${ty}`, x: 0.125 * (sx + tx) + 0.75 * c, y: (sy + ty) / 2 }
  }
  const [path, x, y] = getBezierPath({ sourceX: sx, sourceY: sy, sourcePosition: props.sourcePosition, targetX: tx, targetY: ty, targetPosition: props.targetPosition })
  return { path, x, y }
})
/** O meio do traço como se vê: a metade do comprimento do caminho desenhado (o meio do parâmetro da curva não cai no meio dela). */
const middle = ref<{ x: number; y: number } | null>(null)
watch(
  () => geometry.value.path,
  async () => {
    await nextTick()
    const path = document.getElementById(props.id) as unknown as SVGPathElement | null
    const length = path?.getTotalLength?.() ?? 0
    if (!path || !length) return (middle.value = null)
    const point = path.getPointAtLength(length / 2)
    middle.value = { x: point.x, y: point.y }
  },
  { immediate: true, flush: 'post' },
)
const label = computed(() => middle.value ?? { x: geometry.value.x, y: geometry.value.y })
const open = () => (props.data?.open as (() => void) | undefined)?.()
</script>

<template>
  <BaseEdge :id="id" :path="geometry.path" :marker-end="markerEnd" />
  <EdgeLabelRenderer v-if="badge">
    <ChangeBadge
      :icon="badge.icon"
      :label="$t('reasoning.openLifecycle', { label: badge.label })"
      interactive
      class="nodrag nopan"
      :class="flow && `mi-gflow-${flow}`"
      :style="{ transform: `translate(-50%, -50%) translate(${label.x}px, ${label.y}px)` }"
      @click.stop="open"
    />
  </EdgeLabelRenderer>
</template>
