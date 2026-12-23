<script setup lang="ts">
import EmptyState from '@/shared/components/EmptyState.vue'
import { REASONING_STEP_EVENT } from '@/features/inspector/composables/useArrowKeys'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { MarkerType, VueFlow } from '@xyflow/vue'
import type { Edge, Node, NodeMouseEvent } from '@xyflow/vue'
import '@xyflow/vue/base.css'
import type { Plan } from '@/features/inspector/types/state.types'
import { Icon } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'
import { useSessionStore } from '@/stores/session.store'
import { bracketLanes, layoutGraph, phaseBands } from '../domain/graph-layout'
import { buildGraph, selectionKey, SHOW_MORE_STEP } from '../domain/reasoning-graph'
import type { GraphChipNode, GraphEdge as GraphEdgeModel, GraphNode, GraphStepNode, LifecycleTarget } from '../domain/reasoning-graph'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { STEP_CONCEPT } from '../domain/step-catalog'
import type { StepInfo } from '../domain/step-catalog'
import type { StepChip } from '../domain/step-chips'
import type { ReasoningStep } from '../types/reasoning.types'
import GraphChip from './GraphChip.vue'
import GraphPhase from './GraphPhase.vue'
import GraphEdge from './GraphEdge.vue'
import GraphMore from './GraphMore.vue'
import GraphStep from './GraphStep.vue'
import GraphTools from './GraphTools.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import StepExplain from './StepExplain.vue'
import StepRule from './StepRule.vue'
import { flowText } from '../domain/flow-text'

/**
 * O ciclo como grafo: uma entidade por chip; uma etapa de seleção aponta para o escolhido (passar o mouse nela explica a
 * escolha e o clique lista os outros candidatos); as linhas entre chips são causas, uma por verbo.
 * O clique num chip abre o Life cycle na última ação que ele recebeu no ciclo; o clique no ícone de uma linha, na ocorrência dela.
 * O botão Flow percorre o ciclo na ordem em que as coisas aconteceram, uma linha ou um chip por vez.
 */
const props = defineProps<{ steps: ReasoningStep[]; plans?: ReadonlyMap<string, Plan>; focusEntity?: string | null }>()
const emit = defineEmits<{
  lifecycle: [node: GraphChipNode]
  lifecycleAt: [target: LifecycleTarget]
  pick: [node: GraphStepNode, key: string, rect: DOMRect]
}>()

const inspector = useInspectorStore()
/** Quantas opções rejeitadas a mais cada seleção mostra (o "Show more" soma 3 por clique); volta ao começo ao mudar de ciclo. */
const expanded = ref(new Map<string, number>())
const graph = computed(() => buildGraph(props.steps, props.plans, (goal) => inspector.intentionOfIntendedMeans(goal), expanded.value))
const positions = computed(() => layoutGraph(graph.value))
/** A linha do assunto da busca some quando o evento já está na coluna da etapa (ele está ali, pendurado nela). */
const shown = computed(() => {
  const col = (id: string) => positions.value.get(id)?.column
  return graph.value.edges.filter((e) => !(e.role === 'subject' && e.target.startsWith('step:') && col(e.source) === col(e.target)))
})
const signature = computed(() => graph.value.nodes.map((n) => n.id).join('|'))

// ---- o fluxo, passo a passo
/** Um passo da animação: uma linha (com as pontas dela) ou um chip que não tem linha. */
type Frame = { order: number; edge?: GraphEdgeModel; node?: GraphNode }
const frames = computed<Frame[]>(() => {
  // a linha de ordem das etapas é estrutura, não fato: fica fora da animação
  // nem a linha que só pendura da etapa o que ela usou (sem verbo): ela não diz nada de novo
  const facts = shown.value.filter((e) => e.role !== 'order' && e.role !== 'rejected' && !(e.role === 'step' && !e.badge))
  const linked = new Set(facts.flatMap((e) => [e.source, e.target]))
  return [
    ...facts.map((edge) => ({ order: edge.order, edge })),
    // o chip que a etapa só usou não é um fato do ciclo: não é quadro
    ...graph.value.nodes.filter((n) => n.kind === 'step' && !linked.has(n.id)).map((node) => ({ order: node.order, node })),
  ].sort((a, b) => a.order - b.order)
})
const cursor = ref(-1)
/** A lista do histórico: acompanha o quadro atual quando o Flow anda. */
const flowList = ref<HTMLElement | null>(null)
const playing = ref(false)
/** O Flow está aberto (mesmo num ciclo sem quadros, para dar para andar entre os ciclos). */
const flowOn = ref(false)
/** A listagem do histórico aberta ou fechada; a janela do Flow fica sempre à vista, só com o título e os botões. */
const listOpen = ref(false)
const active = computed(() => flowOn.value)
const STEP_MS = 1100
let timer: number | undefined

const stop = () => {
  playing.value = false
  flowOn.value = false
  cursor.value = -1
}
const advance = () => {
  if (cursor.value < frames.value.length - 1) cursor.value++
  else playing.value = false
}
const start = () => {
  if (!frames.value.length) return
  // só começa a andar quando a pessoa mandar: o primeiro quadro fica parado
  flowOn.value = true
  cursor.value = 0
  playing.value = false
  placeFlow()
}
/** Play e Próximo com o Flow ainda fechado começam o Flow: Play já andando, Próximo parado no primeiro quadro. */
const onPlay = () => {
  if (!active.value) {
    start()
    playing.value = frames.value.length > 0
  } else toggle()
}
const onNext = () => {
  if (!active.value) start()
  else step(1)
}
/** As setas do teclado com o Reasoning em foco: andam um quadro (o primeiro toque abre o Step by Step). */
const onArrow = (e: Event) => {
  const delta = (e as CustomEvent<number>).detail === -1 ? -1 : 1
  if (!active.value) {
    if (delta === 1) onNext()
    return
  }
  step(delta)
}
onMounted(() => window.addEventListener(REASONING_STEP_EVENT, onArrow))
onBeforeUnmount(() => window.removeEventListener(REASONING_STEP_EVENT, onArrow))
const toggle = () => {
  if (!playing.value && cursor.value >= frames.value.length - 1) cursor.value = 0
  playing.value = !playing.value
}

// além do último (ou antes do primeiro) quadro, o Flow segue para o ciclo seguinte (ou anterior) e abre no quadro certo
const session = useSessionStore()
watch(() => session.shown?.cycle, () => (expanded.value = new Map()))
const canPreviousCycle = computed(() => (session.shown?.cycle ?? 0) > (session.selected?.oldestCycle ?? 0))
const canNextCycle = computed(() => !session.isLive)
let arriving: 'first' | 'last' | null = null
const step = (delta: 1 | -1) => {
  playing.value = false
  const last = frames.value.length - 1
  if (delta > 0 && cursor.value >= last) {
    if (!canNextCycle.value) return
    arriving = 'first'
    session.step(1)
  } else if (delta < 0 && cursor.value <= 0) {
    if (!canPreviousCycle.value) return
    arriving = 'last'
    session.step(-1)
  } else cursor.value += delta
}
watch(cursor, async () => {
  await nextTick()
  flowList.value?.querySelector<HTMLElement>('.mi-gflowlog-now')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
})
watch(playing, (on) => {
  window.clearInterval(timer)
  if (on) timer = window.setInterval(advance, STEP_MS)
})
// outro ciclo, outro grafo: a animação recomeça do zero, ou continua no quadro de chegada quando foi o Flow que mudou o ciclo
watch(signature, () => {
  if (flowOn.value && arriving) {
    cursor.value = arriving === 'first' ? 0 : frames.value.length - 1
    arriving = null
    playing.value = false
  } else stop()
})
onBeforeUnmount(() => window.clearInterval(timer))

const nowFrame = computed(() => (active.value ? frames.value[cursor.value] : undefined))
/** Os nós do quadro atual do Flow: a ligação (origem e destino) ou a etapa; o grafo os acompanha. */
const focusIds = computed(() => {
  const f = nowFrame.value
  if (!f) return []
  return f.edge ? [f.edge.source, f.edge.target] : f.node ? [f.node.id] : []
})
const reached = computed(() => {
  const nodes = new Set<string>()
  const edges = new Set<string>()
  if (!active.value) return { nodes, edges }
  for (const f of frames.value.slice(0, cursor.value + 1)) {
    if (f.edge) {
      edges.add(f.edge.id)
      nodes.add(f.edge.source)
      nodes.add(f.edge.target)
    } else if (f.node) nodes.add(f.node.id)
  }
  return { nodes, edges }
})
type Flow = 'future' | 'past' | 'now' | 'hover' | null
/** A entidade sob o mouse: só quando ela se repete no ciclo os chips dela ganham a borda branca e o resto desfoca. */
const hovered = ref<string | null>(null)
const hoverDims = computed(() => !!hovered.value && graph.value.nodes.filter((x) => x.kind === 'chip' && x.entityId === hovered.value).length > 1)
const flowOfNode = (id: string): Flow => {
  if (!active.value && hovered.value) {
    const n = graph.value.nodes.find((x) => x.id === id)
    if (n?.kind === 'chip' && n.entityId === hovered.value) return hoverDims.value ? 'hover' : null
    // a etapa de um chip em destaque sai do desfoque
    if (n?.kind === 'step' && hoverDims.value && graph.value.nodes.some((c) => c.kind === 'chip' && c.entityId === hovered.value && `step:${selectionKey((c.last ?? c.first).step)}` === n.id)) return null
    return hoverDims.value ? 'future' : null
  }
  if (!active.value) return null
  const f = nowFrame.value
  if (f?.edge ? f.edge.source === id || f.edge.target === id : f?.node?.id === id) return 'now'
  return reached.value.nodes.has(id) ? 'past' : 'future'
}
const flowOfEdge = (id: string): Flow => {
  if (!active.value && hovered.value) {
    if (!hoverDims.value) return null
    const e = graph.value.edges.find((x) => x.id === id)
    const touches = (node: string) => {
      const n = graph.value.nodes.find((x) => x.id === node)
      return n?.kind === 'chip' && n.entityId === hovered.value
    }
    return e && (touches(e.source) || touches(e.target)) ? null : 'future'
  }
  if (!active.value) return null
  if (nowFrame.value?.edge?.id === id) return 'now'
  return reached.value.edges.has(id) ? 'past' : 'future'
}

/** O ícone de um quadro: o verbo da ligação; sem verbo, o ícone do conceito de quem aparece. */
const iconOf = (f: Frame) => {
  if (f.edge?.badge) return f.edge.badge.icon
  const n = f.node ?? graph.value.nodes.find((x) => x.id === (f.edge?.source ?? ''))
  if (!n) return null
  if (n.kind === 'more') return null
  return n.kind === 'step' ? CONCEPT_ICON[STEP_CONCEPT[n.step.step] ?? 'plan'] : CONCEPT_ICON[n.chip.kind]
}
const history = computed(() => frames.value.map((f, i) => ({ index: i, ...flowText(f.edge, f.node, graph.value.nodes), icon: iconOf(f) })))

/**
 * Com o Step by Step andando e o histórico fechado, o quadro do acontecimento aparece ao lado do chip dele (de quem recebe,
 * numa ligação), para ler o que acontece conforme se navega; ao abrir o histórico ele some, porque a lista já o mostra.
 */
/** Sem o Step by Step, o mesmo cartão aparece ao passar o mouse num chip que não é de escolha (os de escolha têm a explicação própria). */
const hoverFrame = ref<{ id: string; index: number } | null>(null)
const peekItem = computed(() => {
  if (active.value) return !listOpen.value && cursor.value >= 0 ? history.value[cursor.value] ?? null : null
  return hoverFrame.value ? history.value[hoverFrame.value.index] ?? null : null
})
const peekId = computed(() => {
  if (!active.value) return hoverFrame.value?.id ?? null
  const f = nowFrame.value
  return f ? (f.edge ? f.edge.target : f.node?.id ?? null) : null
})
const peek = ref<{ x: number; y: number } | null>(null)
const PEEK_W = 300
let peekFrame = 0
const trackPeek = () => {
  const box = wrap.value
  const id = peekId.value
  const el = box && id ? box.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`) : null
  if (box && el) {
    const r = el.getBoundingClientRect()
    const w = box.getBoundingClientRect()
    const right = r.right - w.left + 12
    const x = Math.round(right + PEEK_W <= w.width - 4 ? right : Math.max(4, r.left - w.left - 12 - PEEK_W))
    const y = Math.round(Math.max(4, Math.min(r.top - w.top, w.height - 120)))
    if (peek.value?.x !== x || peek.value?.y !== y) peek.value = { x, y }
  } else if (peek.value) peek.value = null
  peekFrame = requestAnimationFrame(trackPeek)
}
watch(
  () => !!peekItem.value,
  (on) => {
    cancelAnimationFrame(peekFrame)
    if (on) peekFrame = requestAnimationFrame(trackPeek)
    else peek.value = null
  },
  { immediate: true },
)
onBeforeUnmount(() => cancelAnimationFrame(peekFrame))

const lanes = computed(() => bracketLanes(graph.value, (id) => positions.value.get(id)?.column, (id) => positions.value.get(id)?.row))
const bands = computed(() => phaseBands(graph.value, positions.value))
const nodes = computed<Node[]>(() => [
  ...bands.value.map((b) => ({ id: b.id, type: 'phase', position: { x: b.x, y: b.y }, data: { band: b }, style: { width: `${b.width}px`, height: `${b.height}px` }, zIndex: -1, draggable: false, selectable: false, connectable: false, focusable: false })),
  ...graph.value.nodes.map((n) => ({
    id: n.id,
    type: n.kind === 'step' ? 'step' : n.kind === 'more' ? 'more' : 'chip',
    position: { x: positions.value.get(n.id)?.x ?? 0, y: positions.value.get(n.id)?.y ?? 0 },
    data: { node: n, badges: shown.value.filter((e) => e.target === n.id && e.badge && e.source.startsWith('step:')).map((e) => ({ badge: e.badge!, flow: flowOfEdge(e.id), open: () => emit('lifecycleAt', e.badge!.at) })), focused: n.kind === 'chip' && n.entityId === props.focusEntity, flow: n.kind === 'more' ? null : flowOfNode(n.id) },
    draggable: false,
    selectable: false,
    connectable: false,
  })),
])
const left = (e: GraphEdgeModel) => lanes.value.get(`${e.source}>${e.target}`)?.side === 'left'
/** `tree` da etapa ao que ela fez na própria coluna, `bracket` entre chips da mesma coluna, `curve` entre colunas. */
const modeOf = (e: GraphEdgeModel): 'tree' | 'bracket' | 'curve' => {
  const same = positions.value.get(e.source)?.column === positions.value.get(e.target)?.column
  if (!same || e.role === 'order') return 'curve'
  return e.source.startsWith('step:') || positions.value.get(e.target)?.parent === e.source ? 'tree' : 'bracket'
}
// a linha da etapa ao chip da própria coluna não se desenha: o selo no canto do chip (✓, +, ✋, −) diz o que a etapa fez
const edges = computed<Edge[]>(() =>
  shown.value.filter((e) => modeOf(e) !== 'tree').map((e) => {
    const flow = e.role === 'order' || e.role === 'rejected' || (e.role === 'step' && !e.badge) ? null : flowOfEdge(e.id)
    const mode = modeOf(e)
    return {
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: mode === 'tree' ? 'b' : mode === 'bracket' && left(e) ? 'sl' : 'r',
      targetHandle: mode === 'bracket' && !left(e) ? 'tr' : 'l',
      type: 'badged',
      data: { badge: e.badge, index: e.index, count: e.count, mode, lane: lanes.value.get(`${e.source}>${e.target}`)?.lane ?? 0, side: lanes.value.get(`${e.source}>${e.target}`)?.side ?? 'right', flow, open: e.badge ? () => emit('lifecycleAt', e.badge!.at) : undefined },
      class: `mi-gedge-${e.role}${flow ? ` mi-gflow-${flow}` : ''}`,
      selectable: false,
      markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--g-edge)', width: 14, height: 14 },
    }
  }),
)

const wrap = ref<HTMLElement | null>(null)

// a janela do histórico do Flow: arrasta pelo cabeçalho e redimensiona pelas bordas e pelo canto, dentro do painel
const flowBox = reactive({ x: 8, y: 8, w: 320, h: 300 })
/** A margem padrão da janela com o topo e o lado direito do painel. */
const FLOW_MARGIN = 16
/** Enquanto a pessoa não mexe na janela aberta, ela fica no canto superior direito. */
let flowMoved = false
const placeFlow = () => {
  if (flowMoved) return
  const width = wrap.value?.clientWidth ?? 0
  flowBox.x = Math.max(FLOW_MARGIN, width - flowBox.w - (FLOW_MARGIN - 1))
  flowBox.y = FLOW_MARGIN - 4
}
/** Fechada: do tamanho do conteúdo e presa ao canto, sem mover. Aberta: com a largura e a posição da janela. */
const flowStyle = computed(() => (listOpen.value ? { left: `${flowBox.x}px`, top: `${flowBox.y}px`, width: `${flowBox.w}px`, height: `${flowBox.h}px` } : { right: `${FLOW_MARGIN - 1}px`, top: `${FLOW_MARGIN - 4}px`, width: 'max-content' }))
/** Fechar devolve a janela à posição original; abrir a põe no canto. */
const toggleList = () => {
  if (listOpen.value) {
    flowMoved = false
    listOpen.value = false
    return
  }
  placeFlow()
  listOpen.value = true
}
// a janela aparece com o grafo: no canto superior direito, até a pessoa movê-la
watch(
  () => graph.value.nodes.length > 0,
  async (has) => {
    if (!has) return
    await nextTick()
    placeFlow()
  },
  { immediate: true },
)
const MIN_W = 240
const MIN_H = 140
function dragFlow(e: PointerEvent, mode: 'move' | 'e' | 's' | 'se') {
  if ((e.target as HTMLElement).closest('button')) return
  e.preventDefault()
  const bounds = wrap.value?.getBoundingClientRect()
  const maxW = bounds?.width ?? 1200
  const maxH = bounds?.height ?? 800
  flowMoved = true
  const o = { px: e.clientX, py: e.clientY, x: flowBox.x, y: flowBox.y, w: flowBox.w, h: flowBox.h }
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - o.px
    const dy = ev.clientY - o.py
    if (mode === 'move') {
      flowBox.x = Math.min(Math.max(0, o.x + dx), Math.max(0, maxW - flowBox.w))
      flowBox.y = Math.min(Math.max(0, o.y + dy), Math.max(0, maxH - flowBox.h))
      return
    }
    if (mode !== 's') flowBox.w = Math.min(Math.max(MIN_W, o.w + dx), maxW - flowBox.x)
    if (mode !== 'e') flowBox.h = Math.min(Math.max(MIN_H, o.h + dy), maxH - flowBox.y)
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
/** A regra de uma etapa aparece ao passar o mouse na pílula (qualquer etapa) e fica enquanto o mouse estiver nela. */
const rule = ref<{ node: GraphStepNode; x: number; y: number; h: number } | null>(null)
/** A explicação de um chip que faz parte de uma escolha: abre ao lado dele ao passar o mouse. */
const explain = ref<{ chip: StepChip; info: StepInfo; x: number; y: number; h: number } | null>(null)
/** O espaço que sobra do cartão até a borda de baixo do grafo: se o conteúdo não cabe, o cartão rola por dentro. */
const roomBelow = (y: number, height: number) => Math.max(120, height - y - 8)
let closeTimer: number | undefined
let overRule = false
const cancelClose = () => window.clearTimeout(closeTimer)
const scheduleClose = () => {
  cancelClose()
  // o mouse no cartão da regra (ou a pílula redesenhada com o ciclo ao vivo) não o fecha
  if (overRule) return
  closeTimer = window.setTimeout(() => {
    rule.value = null
    explain.value = null
  }, 220)
}
const closePops = () => {
  overRule = false
  cancelClose()
  rule.value = null
  explain.value = null
}
const POP_W = 300
function onNodeClick({ event, node }: NodeMouseEvent) {
  const n = node.data?.node as GraphNode | undefined
  // um nó que acabou de sair do grafo (o Show more que se esgotou) ainda pode receber o último evento do mouse
  if (!n) return
  if (n.kind === 'chip') emit('lifecycle', n)
  if (n.kind === 'more') {
    const sel = n.id.slice('more:'.length)
    const next = new Map(expanded.value)
    next.set(sel, (next.get(sel) ?? 0) + SHOW_MORE_STEP)
    expanded.value = next
  }
}

/** Passar o mouse num chip marca a entidade; numa pílula de etapa mostra a regra dela, abaixo da pílula. */
function onEnter({ event, node }: NodeMouseEvent) {
  const n = node.data?.node as GraphNode | undefined
  // um nó que acabou de sair do grafo (o Show more que se esgotou) ainda pode receber o último evento do mouse
  if (!n) return
  hovered.value = n.kind === 'chip' ? n.entityId : null
  hoverFrame.value = null
  if (n.kind === 'chip' && !n.chip.candidate && !active.value) {
    // o último acontecimento que chegou a este chip no ciclo
    const index = frames.value.map((f) => f.edge?.target).lastIndexOf(n.id)
    if (index >= 0) hoverFrame.value = { id: n.id, index }
  }
  if (n.kind === 'chip' && n.chip.candidate) {
    cancelClose()
    const box = ((event as MouseEvent).target as HTMLElement).closest('.vue-flow__node')?.getBoundingClientRect()
    const r = wrap.value?.getBoundingClientRect()
    if (!box || !r) return
    const width = 360
    const right = box.right - r.left + 8
    const x = right + width <= r.width ? right : Math.max(4, box.left - r.left - 8 - width)
    rule.value = null
    const y = Math.max(4, Math.min(box.top - r.top, r.height - 160))
    explain.value = { chip: n.chip, info: (n.last ?? n.first).info, x, y, h: roomBelow(y, r.height) }
    return
  }
  if (n.kind !== 'step') return
  explain.value = null
  cancelClose()
  if (rule.value?.node.id === n.id) return
  const box = ((event as MouseEvent).target as HTMLElement).closest('.vue-flow__node')?.getBoundingClientRect()
  const r = wrap.value?.getBoundingClientRect()
  if (!box || !r) return
  const y = Math.max(4, Math.min(box.bottom - r.top + 2, r.height - 100))
  rule.value = { node: n, x: Math.max(4, Math.min(box.left - r.left, r.width - POP_W - 4)), y, h: roomBelow(y, r.height) }
}
function onLeave() {
  hovered.value = null
  hoverFrame.value = null
  scheduleClose()
}
</script>

<template>
  <div ref="wrap" class="mi-graph" style="position: relative; flex: 1 1 0; min-height: 0" @pointerdown.stop>
    <EmptyState v-if="!graph.nodes.length" icon="reasoning" text="No reasoning in this cycle" relevant />
    <VueFlow
      v-else
      :nodes="nodes"
      :edges="edges"
      :nodes-draggable="false"
      :nodes-connectable="false"
      :elements-selectable="false"
      :min-zoom="0.2"
      :max-zoom="2"
      fit-view-on-init
      attribution-position="bottom-left"
      @node-click="onNodeClick"
      @node-mouse-enter="onEnter"
      @node-mouse-leave="onLeave"
      @move-start="closePops"
    >
      <template #node-chip="p"><GraphChip v-bind="p" /></template>
      <template #node-step="p"><GraphStep v-bind="p" /></template>
      <template #node-more="p"><GraphMore v-bind="p" /></template>
      <template #node-phase="p"><GraphPhase v-bind="p" /></template>
      <template #edge-badged="p"><GraphEdge v-bind="p" /></template>
      <GraphTools :signature="signature" :hold="active" :follow="active" :focus="focusIds" />
    </VueFlow>
    <section v-if="graph.nodes.length" class="mi-panel mi-card mi-gflowlog" aria-label="Step by Step" :style="flowStyle">
      <div class="mi-ph" :style="{ cursor: listOpen ? 'grab' : 'default', userSelect: 'none' }" @pointerdown="listOpen && dragFlow($event, 'move')">
        <button v-if="active" type="button" class="mi-btn mi-icon mi-x" title="Exit Step by Step" aria-label="Exit Step by Step" @click="stop"><Icon name="rollback" /></button>
        <span style="color: var(--text); display: inline-grid; margin-left: var(--sp-8)"><Icon name="play" /></span>
        <h2>Step by Step</h2>
        <span v-if="active" class="mi-count">{{ frames.length ? cursor + 1 : 0 }} / {{ frames.length }}</span>
        <span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-4)">
          <button type="button" class="mi-btn mi-icon" title="Previous" aria-label="Previous" :disabled="!active || (cursor <= 0 && !canPreviousCycle)" @click="step(-1)"><Icon name="previous" /></button>
          <button type="button" class="mi-btn mi-icon" :title="playing ? 'Pause' : 'Play'" :aria-label="playing ? 'Pause' : 'Play'" :disabled="!frames.length" @click="onPlay"><Icon :name="playing ? 'pause' : 'play'" /></button>
          <button type="button" class="mi-btn mi-icon" title="Next" aria-label="Next" :disabled="!frames.length || (active && cursor >= frames.length - 1 && !canNextCycle)" @click="onNext"><Icon name="next" /></button>
        </span>
        <button type="button" class="mi-btn mi-icon mi-x" :title="listOpen ? 'Hide history' : 'Show history'" :aria-label="listOpen ? 'Hide history' : 'Show history'" :aria-expanded="listOpen" @click="toggleList"><span class="mi-gchev" :class="listOpen && 'mi-gchev-open'"><Icon name="chevron-down" /></span></button>
      </div>
      <template v-if="listOpen">
        <div class="mi-gflowlog-rule" />
        <ol ref="flowList" class="mi-gflowlog-list">
          <li v-for="h in history" :key="h.index" :class="[h.index === cursor && 'mi-gflowlog-now', h.index > cursor && 'mi-gflowlog-next']">
            <button type="button" class="mi-gflowlog-item" :title="h.text" @click="playing = false; if (!active) start(); cursor = h.index">
              <span class="mi-gflowlog-sq"><Icon v-if="h.icon" :name="h.icon === 'badge-new' ? 'plus-lg' : h.icon === 'badge-removed' ? 'minus-lg' : h.icon === 'badge-change' ? 'life-change' : h.icon" /><template v-else>{{ h.index + 1 }}</template></span>
              <span class="mi-gflowlog-body">
                <span class="mi-gflowlog-t">{{ h.text }}</span>
                <span v-for="r in h.rows" :key="(r.verb ?? '') + r.id" class="mi-lrow"><span v-if="r.verb" class="mi-llab">{{ r.verb }}</span><EntityChip :type="r.type" :id="r.id" :label="r.label" :id-badge="r.badge" icon static /></span>
              </span>
            </button>
          </li>
        </ol>
        <div aria-hidden="true" style="position: absolute; top: 36px; right: 0; bottom: 12px; width: 6px; cursor: ew-resize; z-index: 2" @pointerdown.stop.prevent="dragFlow($event, 'e')" />
        <div aria-hidden="true" style="position: absolute; left: 0; right: 12px; bottom: 0; height: 6px; cursor: ns-resize; z-index: 2" @pointerdown.stop.prevent="dragFlow($event, 's')" />
        <div aria-hidden="true" title="Resize" style="position: absolute; right: 0; bottom: 0; width: 12px; height: 12px; cursor: nwse-resize; z-index: 3" @pointerdown.stop.prevent="dragFlow($event, 'se')" />
      </template>
    </section>
    <section v-if="peekItem && peek" class="mi-panel mi-card mi-gpop mi-gpeek" aria-label="Step by Step reading" :style="{ left: `${peek.x}px`, top: `${peek.y}px` }">
      <div class="mi-gflowlog-item">
        <span class="mi-gflowlog-sq"><Icon v-if="peekItem.icon" :name="peekItem.icon === 'badge-new' ? 'plus-lg' : peekItem.icon === 'badge-removed' ? 'minus-lg' : peekItem.icon === 'badge-change' ? 'life-change' : peekItem.icon" /><template v-else>{{ peekItem.index + 1 }}</template></span>
        <span class="mi-gflowlog-body">
          <span class="mi-gflowlog-t">{{ peekItem.text }}</span>
          <span v-for="r in peekItem.rows" :key="(r.verb ?? '') + r.id" class="mi-lrow"><span v-if="r.verb" class="mi-llab">{{ r.verb }}</span><EntityChip :type="r.type" :id="r.id" :label="r.label" :id-badge="r.badge" icon static /></span>
        </span>
      </div>
    </section>
    <StepRule v-if="rule" :node="rule.node" :style="{ left: `${rule.x}px`, top: `${rule.y}px`, maxHeight: `${rule.h}px` }" @pointerenter="overRule = true; cancelClose()" @pointerleave="overRule = false; scheduleClose()" />
    <StepExplain v-if="explain" :chip="explain.chip" :info="explain.info" :plans="plans" :style="{ left: `${explain.x}px`, top: `${explain.y}px`, maxHeight: `${explain.h}px` }" @pointerenter="overRule = true; cancelClose()" @pointerleave="overRule = false; scheduleClose()" />
  </div>
</template>
