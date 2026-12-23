<script setup lang="ts">
import Notice from '@/shared/components/Notice.vue'
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useLayoutStore } from '@/stores/layout.store'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import { useAllAgentsDockStore } from '@/stores/all-agents-dock.store'
import { useSessionStore } from '@/stores/session.store'
import { useProgram } from '@/features/inspector/composables/useProgram'
import { useReasoning } from '../composables/useReasoning'
import type { StepInfo } from '../domain/step-catalog'
import type { StepChip } from '../domain/step-chips'
import type { ReasoningStep } from '../types/reasoning.types'
import LoadingState from '@/shared/components/LoadingState.vue'
import ExplainDialog from './ExplainDialog.vue'
import ReasoningGraph from './ReasoningGraph.vue'
import { lifecycleKind } from '../domain/reasoning-graph'
import type { GraphChipNode, GraphStepNode, LifecycleTarget } from '../domain/reasoning-graph'

/** Corpo do painel Reasoning: o ciclo como grafo, com as etapas em colunas por fase, e a explicação das escolhas. */
const session = useSessionStore()
const dock = useAllAgentsDockStore()
const layout = useLayoutStore()
const lifecycle = useLifecycleStore()
const { selectedAgent, shown } = storeToRefs(session)

const cycle = computed(() => shown.value?.cycle ?? null)
const enabled = computed(() => (session.allAgents ? !!session.sidePanels.reason || dock.shown.has('reason') : layout.visible.reason))
const { data, error, loading } = useReasoning(selectedAgent, cycle, enabled)
/** Só quando o ciclo mostrado ainda não chegou: as leituras seguintes do mesmo ciclo ao vivo não piscam o indicador. */
const showLoading = computed(() => loading.value && data.value?.cycle !== cycle.value)

const explained = ref<{ chip: StepChip; step: StepInfo } | null>(null)
const anchor = ref({ left: 12, bottom: 12, maxHeight: 400 })

const steps = computed<ReasoningStep[]>(() => data.value?.steps ?? [])
watch([selectedAgent, cycle], () => {
  explained.value = null
})

// a entidade escolhida numa janela de Life cycle acende os chips dela no grafo
const focus = computed(() => lifecycle.focus)

const { plans } = useProgram()
const plansById = computed(() => new Map(plans.value.map((p) => [p.id, p])))

/** Um clique numa opção do popover de uma etapa: o plano abre a explicação da escolha, as outras entidades abrem o Life cycle. */
function onGraphPick(node: GraphStepNode, key: string, rect: DOMRect) {
  const chip = node.options.find((c) => c.key === key)
  if (!chip) return
  if (chip.candidate) {
    // a explicação abre ao lado da opção clicada (à direita, ou à esquerda se não couber), com a base alinhada à dela
    const width = 360
    const left = rect.right + 8 + width <= window.innerWidth ? rect.right + 8 : Math.max(8, rect.left - 8 - width)
    anchor.value = { left, bottom: Math.max(8, window.innerHeight - rect.bottom), maxHeight: Math.max(220, rect.bottom - 8) }
    explained.value = { chip, step: node.info }
  } else if (chip.id && session.selectedAgent) lifecycle.open({ agent: session.selectedAgent, id: chip.id, type: chip.entityType, label: chip.text })
}

/** O chip (ou selo) em que a pessoa clicou por último: o Life cycle abre ao lado dele. */
let clicked: DOMRect | null = null
function rememberClick(e: PointerEvent) {
  const el = e.target as HTMLElement | null
  clicked = (el?.closest('.vue-flow__node') ?? el)?.getBoundingClientRect() ?? null
}
const LIFECYCLE_W = 420
/** Onde abrir o Life cycle ao lado do chip: à direita dele, ou à esquerda se não couber; o `open` do store recua 24 px em x e desce 14 em y. */
function besideChip(): { x: number; y: number } | undefined {
  const r = clicked
  if (!r) return undefined
  const right = r.right + 8
  const left = right + LIFECYCLE_W <= window.innerWidth - 12 ? right : r.left - 8 - LIFECYCLE_W
  return { x: left + 24, y: r.top - 14 }
}

/** Abre o Life cycle da entidade no momento do passo, com o tipo da ocorrência (nasceu, mudou, terminou) quando há. */
function openLifecycleAt(entity: { id: string; type: string; label: string }, step: ReasoningStep, kind: LifecycleTarget['kind']) {
  if (!entity.id || !session.selectedAgent) return
  const cycle = session.shown?.cycle
  const highlight = cycle != null ? { cycle, step: step.step, iteration: step.iteration, ordinal: step.ordinal, kind } : null
  lifecycle.open({ agent: session.selectedAgent, id: entity.id, type: entity.type, label: entity.label }, besideChip(), highlight)
}

/** O clique num chip do grafo abre o Life cycle na última ação que ele recebeu neste ciclo. */
function onGraphLifecycle(node: GraphChipNode) {
  const occ = node.last ?? node.first
  openLifecycleAt({ id: node.chip.id ?? '', type: node.chip.entityType, label: node.chip.text }, occ.step, lifecycleKind(occ.chip))
}

/** O clique no ícone de uma linha abre a ocorrência a que ela se refere. */
function onGraphLifecycleAt(target: LifecycleTarget) {
  openLifecycleAt(target.entity, target.step, target.kind)
}
</script>

<template>
  <div class="mi-tracer-wrap" style="position: relative; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column" @pointerdown.capture="rememberClick">
    <Notice v-if="error">{{ error }}</Notice>
    <div v-if="showLoading" class="mi-loading-overlay"><LoadingState :label="$t('reasoning.loading')" /></div>
    <ReasoningGraph :steps="steps" :plans="plansById" :focus-entity="focus?.entityId ?? null" @lifecycle="onGraphLifecycle" @lifecycle-at="onGraphLifecycleAt" @pick="onGraphPick" />
    <ExplainDialog v-if="explained" :chip="explained.chip" :step="explained.step" :plans="plansById" :anchor="anchor" @close="explained = null" />
  </div>
</template>
