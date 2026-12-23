<script setup lang="ts">
import Notice from '@/shared/components/Notice.vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { describeError } from '@/shared/api/describe-error'
import LoadingState from '@/shared/components/LoadingState.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { CONCEPT_COLORS, CONCEPT_ICON, conceptOf } from '@/shared/domain/entities'
import { numericId } from '@/shared/domain/ids'
import { Icon, IconButton } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import type { LifecycleWindow } from '@/stores/lifecycle.store'
import { useSessionStore } from '@/stores/session.store'
import { lifecycleService } from '../services/lifecycle.service'
import { stepTitle } from '@/features/reasoning/domain/step-catalog'
import { deedConcept } from '@/shared/domain/deeds'
import { t } from '@/shared/i18n'
import { describeEntry, isRedundant, valueEntityLabel } from '../domain/entry-text'
import type { LifecycleEntry } from '../types/lifecycle.types'

/** Uma janela de Life cycle: nascimento, mudanças e fim da entidade, cada nó com causa, origem e posição. */
const props = defineProps<{ win: LifecycleWindow }>()
const emit = defineEmits<{ close: []; drag: [e: PointerEvent, mode: 'move' | 'e' | 's' | 'se'] }>()

const session = useSessionStore()
const layout = useLayoutStore()
const lifecycle = useLifecycleStore()

/**
 * Um trecho da janela (D-179): a entidade da janela e, encadeadas acima dela, as causas. Cada trecho guarda as entradas
 * da mais recente para a mais antiga, o cursor da página mais antiga e, numa mensagem, quem enviou e quem recebeu.
 */
interface Segment {
  target: { agent: string; id: string; type: string; label: string }
  raw: LifecycleEntry[]
  next: number | string | null
  sender: string | null
  receiver: string | null
}
/** O primeiro trecho é a entidade da janela; cada seguinte é a causa do nascimento do anterior (mais antigo, mostrado acima). */
const segments = ref<Segment[]>([{ target: { agent: props.win.agent, id: props.win.id, type: props.win.type, label: props.win.label }, raw: [], next: null, sender: null, receiver: null }])
const main = computed(() => segments.value[0]!)
/** O trecho mais antigo: o que a rolagem para cima e o "voltar" estendem. */
const oldest = computed(() => segments.value[segments.value.length - 1]!)
/** As entradas de um trecho, sem as de contabilidade que repetem outra do mesmo momento. */
const visibleOf = (seg: Segment) => seg.raw.filter((e) => !isRedundant(e, seg.raw))
/** O que a lista mostra, da mais recente para a mais antiga: a entidade da janela, depois a causa, depois a causa da causa. */
const entries = computed(() => segments.value.flatMap(visibleOf))
/** O trecho de cada entrada, pela sequência (única no MAS). */
const segmentOf = computed(() => new Map(segments.value.flatMap((seg) => visibleOf(seg).map((e) => [e.sequence, seg] as const))))
/** Aviso na janela quando o salto não é possível (ciclo podado ou agente que saiu do sistema). */
const jumpNote = ref<string | null>(null)
/** Quem enviou: a mensagem que causou a entrada ou, na chegada da própria mensagem, o remetente dela. */
const senderOf = (e: LifecycleEntry) => e.cause?.by?.sender ?? e.cause?.sender ?? (e.kind === 'START' ? segmentOf.value.get(e.sequence)?.sender ?? null : null)
/** O começo do histórico foi podado: chegou-se ao fim da lista do trecho mais antigo e a entrada mais antiga não é o nascimento. */
const startPruned = computed(() => oldest.value.next === null && oldest.value.raw.length > 0 && oldest.value.raw[oldest.value.raw.length - 1]!.kind !== 'START')
/** A causa do nascimento do trecho mais antigo, quando há e ainda não foi carregada (D-179). */
const causeAbove = computed(() => {
  const seg = oldest.value
  const birth = seg.raw[seg.raw.length - 1]
  const by = birth?.kind === 'START' && seg.next === null ? birth.cause?.by : null
  return by && by.id && !segments.value.some((x) => x.target.id === by.id) ? by : null
})
const error = ref<string | null>(null)
const loading = ref(false)

/** Instante até o qual rolagens feitas pelo próprio código (centralizar a entrada) não disparam carga. */
let quietUntil = 0
const loadingNewer = ref(false)
let lastNewerAt = 0

/** A primeira página do trecho ou, com `more`, as entradas mais antigas que as carregadas (entram em cima, sem mover o que se lê). */
async function load(more = false, seg: Segment = more ? oldest.value : main.value) {
  loading.value = true
  try {
    const res = await lifecycleService.get(seg.target.agent, seg.target.id, { before: more ? seg.next : null })
    if (!res.data) return
    const box = body.value
    const before = box?.scrollHeight ?? 0
    seg.raw = more ? [...seg.raw, ...res.data.entries] : res.data.entries
    seg.next = res.data.nextCursor
    seg.sender = res.data.sender ?? seg.sender
    seg.receiver = res.data.receiver ?? seg.receiver
    if (more && box) {
      quietUntil = Date.now() + 400
      await nextTick()
      box.scrollTop += box.scrollHeight - before
    }
    error.value = null
  } catch (cause) {
    error.value = describeError(cause)
  } finally {
    loading.value = false
  }
}

/** As entradas mais novas que a mais nova carregada da entidade da janela (o agente continuou rodando); entram embaixo. */
async function loadNewer() {
  const seg = main.value
  if (loadingNewer.value || !seg.raw.length) return
  loadingNewer.value = true
  lastNewerAt = Date.now()
  try {
    const newest = seg.raw.reduce((m, e) => Math.max(m, e.sequence), -1)
    const res = await lifecycleService.get(seg.target.agent, seg.target.id, { after: newest })
    const known = new Set(seg.raw.map((e) => e.sequence))
    const fresh = (res.data?.entries ?? []).filter((e) => !known.has(e.sequence)).reverse()
    if (fresh.length) seg.raw = [...fresh, ...seg.raw]
  } catch (cause) {
    error.value = describeError(cause)
  } finally {
    loadingNewer.value = false
  }
}

/** O fim da rolagem carrega mais: o topo traz as mais antigas e o fundo, as mais novas. */
function onScroll() {
  const box = body.value
  if (!box || Date.now() < quietUntil) return
  if (box.scrollTop < 48 && oldest.value.next !== null && !loading.value) void load(true)
  if (box.scrollHeight - box.scrollTop - box.clientHeight < 48 && Date.now() - lastNewerAt > 1500) void loadNewer()
}
/** A ocorrência selecionada: fica marcada até outra ser escolhida (não é temporária). */
/** A API entrega da mais recente para a mais antiga; a lista mostra da mais antiga (em cima) para a mais recente (embaixo). */
const shown = computed(() => [...entries.value].reverse())
const selectedSequence = ref<number | null>(null)
const body = ref<HTMLElement | null>(null)
const isSelected = (e: LifecycleEntry) => e.sequence === selectedSequence.value
const selectedIndex = computed(() => entries.value.findIndex(isSelected))
// a lista vem da mais recente para a mais antiga (a poda tira as antigas): `first` é a mais antiga e `last` a mais recente
const atFirst = computed(() => oldest.value.next === null && selectedIndex.value === entries.value.length - 1 && !causeAbove.value)
const atLast = computed(() => selectedIndex.value <= 0)

/** Rola a janela até a ocorrência selecionada ficar no meio da área visível. */
function centerSelected() {
  quietUntil = Date.now() + 700
  const box = body.value
  const el = box?.querySelector<HTMLElement>('[data-selected="true"]')
  if (!box || !el) return
  const b = box.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  box.scrollTop += r.top - b.top - (b.height - r.height) / 2
}
/** Escolhe a ocorrência: o Reasoning a destaca e, com `navigate`, o inspetor vai ao ciclo dela. */
async function select(sequence: number | null, center = true, navigate = false) {
  selectedSequence.value = sequence
  const entry = entries.value.find((e) => e.sequence === sequence)
  if (entry) {
    lifecycle.setFocus(props.win.key, segmentOf.value.get(entry.sequence)?.target.id ?? props.win.id, { cycle: entry.moment.cycle, step: entry.moment.step, iteration: entry.moment.iteration, ordinal: entry.moment.ordinal, kind: entry.kind })
    if (navigate) goTo(entry)
  }
  if (!center) return
  await nextTick()
  centerSelected()
  // o layout ainda pode se ajustar (fontes, janela recém-aberta): confere de novo logo depois
  window.setTimeout(centerSelected, 250)
}
/** Carrega páginas até a condição valer ou o histórico acabar. */
async function loadUntil(done: () => boolean) {
  for (let page = 0; page < 50 && !done() && oldest.value.next !== null; page++) await load(true)
}
/** Seleciona o pedido do Reasoning (o momento do passo) ou, sem pedido, o estado da entidade no ciclo atual. */
async function focusMoment() {
  const h = props.win.highlight
  if (h) {
    const sameMoment = (e: LifecycleEntry) => e.moment.cycle === h.cycle && e.moment.step === h.step && e.moment.iteration === h.iteration && e.moment.ordinal === h.ordinal
    // a entidade pode ter várias ocorrências no mesmo passo (muda e termina): vale a do tipo pedido
    const match = (e: LifecycleEntry) => sameMoment(e) && (!h.kind || e.kind === h.kind)
    await loadUntil(() => entries.value.some(sameMoment))
    const hit = entries.value.find(match) ?? entries.value.find(sameMoment)
    if (hit) return select(hit.sequence)
  }
  const cycle = session.shown?.cycle ?? session.selected?.newestCycle ?? Infinity
  await loadUntil(() => entries.value.some((e) => e.moment.cycle <= cycle))
  // a mais recente até o ciclo atual; se a entidade só existe depois dele, a mais antiga que há
  const current = entries.value.find((e) => e.moment.cycle <= cycle) ?? entries.value[entries.value.length - 1]
  if (current) await select(current.sequence)
}
/**
 * D-179: carrega, na mesma janela, a história da causa do nascimento do trecho mais antigo, em cima dele.
 * Devolve a ocorrência da causa em que o nascimento aconteceu (a mais recente até ele), ou nada se a causa não existe mais.
 */
async function extendChain(): Promise<number | null> {
  const by = causeAbove.value
  const last = oldest.value
  const birth = last.raw[last.raw.length - 1]
  if (!by || !birth) return null
  segments.value = [...segments.value, { target: { agent: last.target.agent, id: by.id, type: by.type, label: by.label }, raw: [], next: null, sender: by.sender ?? null, receiver: null }]
  const added = segments.value[segments.value.length - 1]!
  await load(false, added)
  const list = visibleOf(added)
  if (!list.length) {
    segments.value = segments.value.filter((x) => x !== added)
    jumpNote.value = t('lifeWindow.noHistory', { label: by.label })
    return null
  }
  return (list.find((e) => e.sequence <= birth.sequence) ?? list[0]!).sequence
}
async function move(to: 'first' | 'previous' | 'next' | 'last') {
  if ((to === 'next' && selectedIndex.value <= 0) || to === 'last') await loadNewer()
  if (to === 'first') await loadUntil(() => false)
  if (to === 'previous') await loadUntil(() => selectedIndex.value < entries.value.length - 1)
  jumpNote.value = null
  if (to === 'previous' && selectedIndex.value === entries.value.length - 1 && causeAbove.value) {
    const sequence = await extendChain()
    if (sequence !== null) return select(sequence, true, true)
  }
  const list = entries.value
  const i = Math.max(0, selectedIndex.value)
  const target = to === 'last' ? 0 : to === 'first' ? list.length - 1 : to === 'previous' ? Math.min(list.length - 1, i + 1) : Math.max(0, i - 1)
  if (list[target]) await select(list[target].sequence, true, true)
}
onMounted(async () => {
  await load()
  await focusMoment()
})
watch(() => props.win.flash, () => void focusMoment())

const icon = (e: LifecycleEntry): IconName => (e.kind === 'GENERATES' && e.entity?.type === 'message' ? 'send' : e.timeline === 'currentDeed' && (e.kind === 'CHANGE' || e.kind === 'MODIFIES') ? 'chip-action' : e.kind === 'START' ? 'life-start' : e.kind === 'END' || e.kind === 'REMOVES' ? 'life-end' : e.kind === 'CHANGE' || e.kind === 'MODIFIES' ? 'life-change' : 'plus-lg')
const heading = (e: LifecycleEntry) => describeEntry(e, segmentOf.value.get(e.sequence)?.target.type ?? props.win.type)
const phaseIcon = (phase: string): IconName => (phase === 'SENSE' ? 'in-sense' : phase === 'DELIBERATE' ? 'in-deliberate' : 'chip-action')

/** O agente dono do ciclo da entrada: numa mensagem, o remetente para o envio e o receptor para a chegada e a leitura (D-175); nas demais, o da janela. */
function ownerOf(e: LifecycleEntry): string {
  const seg = segmentOf.value.get(e.sequence) ?? main.value
  if (seg.target.type !== 'message') return seg.target.agent
  const receiving = e.code === 'MESSAGE_RECEIVED' || e.code === 'MESSAGE_READ'
  return (receiving ? seg.receiver : seg.sender) ?? seg.target.agent
}

function goTo(e: LifecycleEntry) {
  const agent = ownerOf(e)
  const summary = session.agents.find((a) => a.name === agent)
  jumpNote.value = null
  if (!summary) {
    jumpNote.value = t('lifeWindow.notInSystem', { agent })
    return
  }
  if (summary.oldestCycle != null && e.moment.cycle < summary.oldestCycle) {
    jumpNote.value = t('lifeWindow.notKept', { cycle: e.moment.cycle, agent, oldest: summary.oldestCycle })
    return
  }
  session.openAgentAt(agent, e.moment.cycle)
  layout.show('reason')
  layout.activate('reason')
}

const head = CONCEPT_COLORS[conceptOf(props.win.type)]
const headIcon = CONCEPT_ICON[conceptOf(props.win.type)]
</script>

<template>
  <div role="dialog" :aria-label="$t('lifeWindow.title')" class="mi-dialog" :style="{ position: 'fixed', zIndex: `calc(var(--z-dialog) + ${props.win.z})`, left: `${win.x}px`, top: `${win.y}px`, width: `${win.w}px`, height: `${win.h}px`, maxWidth: '96vw', maxHeight: '90vh' }" @pointerdown="$emit('drag', $event, 'move')">
    <div class="mi-ph" style="cursor: grab; user-select: none">
      <span style="color: var(--text); display: inline-grid; place-items: center; flex-shrink: 0"><Icon name="in-cycle" /></span>
      <h2>{{ $t('lifeWindow.title') }}</h2>
      <div class="mi-cycgroup" style="margin-left: auto; flex-shrink: 0" @pointerdown.stop>
        <IconButton icon="first" :label="$t('lifeWindow.first')" :style="{ opacity: atFirst ? 'var(--op-dim)' : 1 }" @click="move('first')" />
        <IconButton icon="previous" :label="$t('lifeWindow.previous')" :style="{ opacity: atFirst ? 'var(--op-dim)' : 1 }" @click="move('previous')" />
        <IconButton icon="next" :label="$t('lifeWindow.next')" :style="{ opacity: atLast ? 'var(--op-dim)' : 1 }" @click="move('next')" />
        <IconButton icon="last" :label="$t('lifeWindow.last')" :style="{ opacity: atLast ? 'var(--op-dim)' : 1 }" @click="move('last')" />
      </div>
      <IconButton icon="close" :label="$t('common.close')" muted style="flex-shrink: 0; color: var(--text-muted)" @click="emit('close')" />
    </div>
    <div style="flex: 0 0 auto; padding: var(--sp-2) var(--sp-12) 0; display: flex; align-items: center; justify-content: center; gap: var(--sp-8)">
      <span class="mi-bchip" :title="win.label" :style="{ background: head.bg, color: head.fg, display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', flex: '0 1 auto', minWidth: 0 }"><Icon :name="headIcon" style="flex-shrink: 0" /><span style="min-width: 0; overflow-wrap: anywhere">{{ win.label }}</span><span v-if="win.type !== 'belief'" style="opacity: var(--op-soft); flex-shrink: 0">#{{ numericId(win.id) }}</span></span>
    </div>
    <div style="flex: 0 0 auto; height: 1px; background: var(--bd); margin: var(--sp-12) 0 0" />
    <div ref="body" @scroll.passive="onScroll" style="flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column">
      <Notice v-if="error" style="border-radius: var(--r-md); margin: var(--sp-12)">{{ error }}</Notice>
      <Notice v-if="jumpNote" role="status" style="border-radius: var(--r-md); margin: var(--sp-12)">{{ jumpNote }}</Notice>
      <LoadingState v-if="loading && !entries.length" skeleton :label="$t('lifeWindow.loading')" />
      <div v-else-if="loading || startPruned" style="display: flex; align-items: center; justify-content: center; gap: var(--sp-8); text-align: center; padding: var(--sp-12)">
        <span v-if="loading" class="mi-muted">{{ $t('lifeWindow.loadingOlder') }}</span>
        <span v-else class="mi-muted">{{ $t('lifeWindow.end') }}</span>
      </div>
      <div style="display: flex; flex-direction: column">
        <template v-for="(e, i) in shown" :key="e.sequence"><div v-if="i === 0 && (loading || startPruned)" style="height: 1px; background: var(--bd)" /><div v-if="segments.length > 1 && (i === 0 || segmentOf.get(shown[i - 1]!.sequence) !== segmentOf.get(e.sequence))" class="mi-lseg" style="display: flex; align-items: center; justify-content: center; padding: var(--sp-8) var(--sp-12); background: var(--sel-hover); border-top: 1px solid var(--bd); border-bottom: 1px solid var(--bd)"><EntityChip :type="segmentOf.get(e.sequence)!.target.type" :id="segmentOf.get(e.sequence)!.target.id" :label="segmentOf.get(e.sequence)!.target.label" static icon /></div><div class="mi-lentry" :class="isSelected(e) && 'mi-lsel'" :data-selected="isSelected(e)" style="display: flex; gap: var(--sp-16); padding: var(--sp-12); position: relative">
          <div style="flex-shrink: 0; width: 14px; display: flex; flex-direction: column; align-items: center"><span :title="heading(e)" role="img" :aria-label="heading(e)" style="flex-shrink: 0; width: 14px; height: 22px; display: inline-flex; align-items: center; justify-content: center; color: var(--text-muted)"><Icon :name="icon(e)" /></span></div>
          <div class="mi-lbody">
            <div style="display: flex; align-items: flex-start; gap: var(--sp-8)"><span style="font-size: var(--fs-body); line-height: var(--lh-body); overflow-wrap: anywhere; min-width: 0">{{ heading(e) }}</span><button type="button" class="mi-iterbtn mi-golife" :title="$t('lifeWindow.goReasoning')" :aria-label="$t('lifeWindow.goReasoning')" style="width: 22px; min-width: 22px; height: 22px; padding: 0; border: none; margin-left: auto; flex-shrink: 0" @click="select(e.sequence, false, true)"><Icon name="go" /></button></div>
            <div v-if="e.entity" class="mi-lrow"><span class="mi-llab">{{ e.kind === 'REMOVES' ? $t('lifeWindow.removed') : e.kind === 'MODIFIES' ? $t('lifeWindow.modified') : $t('lifeWindow.generated') }}</span><EntityChip :type="e.entity.type" :id="e.entity.id" :label="e.entity.label" :id-badge="e.entity.type === 'event' || e.entity.type === 'intention' ? numericId(e.entity.id) : null" icon /></div>
            <div v-if="e.deed" class="mi-lrow"><span class="mi-llab">{{ $t('lifeWindow.executed') }}</span><EntityChip :type="deedConcept(e.deed.type)" :label="e.deed.content" icon static /></div>
            <div v-if="e.into" class="mi-lrow"><span class="mi-llab">{{ $t('lifeWindow.into') }}</span><EntityChip :type="e.into.type" :id="e.into.id" :label="e.into.label" :id-badge="numericId(e.into.id)" icon /></div>
            <div v-if="e.cause?.by" class="mi-lrow"><span class="mi-llab">{{ $t('lifeWindow.by') }}</span><EntityChip :type="e.cause.by.type" :id="e.cause.by.id" :label="e.cause.by.label" :id-badge="e.cause.by.type === 'message' ? null : numericId(e.cause.by.id)" icon /></div>
            <div v-if="e.valueEntity" class="mi-lrow"><span class="mi-llab">{{ valueEntityLabel(e) }}</span><EntityChip :type="e.valueEntity.type" :id="e.valueEntity.id" :label="e.valueEntity.label" :id-badge="e.valueEntity.type === 'event' || e.valueEntity.type === 'intendedMeans' ? numericId(e.valueEntity.id) : null" icon /></div>
            <div v-if="senderOf(e)" class="mi-lrow"><span class="mi-llab">{{ $t('lifeWindow.from') }}</span><span style="display: inline-flex; align-items: center; gap: var(--sp-4); padding-left: var(--sp-4)"><Icon name="from" />{{ senderOf(e) }}</span></div>
            <div v-if="e.cause?.location?.plan" class="mi-lrow"><span class="mi-llab">{{ $t('lifeWindow.at') }}</span><span class="mi-bchip" :style="{ cursor: 'default', background: CONCEPT_COLORS.plan.bg, color: CONCEPT_COLORS.plan.fg, display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', maxWidth: '100%' }"><Icon name="chip-plan" /><span style="white-space: nowrap; line-height: var(--lh-none)">{{ e.cause.location.plan }}</span><span v-if="e.cause.location.line" :title="$t('lifeWindow.line', { line: e.cause.location.line })" style="opacity: var(--op-soft); display: inline-flex; align-items: center; line-height: var(--lh-none)"><Icon name="line" /><span style="display: block; line-height: var(--lh-none)">{{ e.cause.location.line }}</span></span></span></div>
            <div class="mi-lrow" style="min-height: 22px">
              <span class="mi-llab">{{ $t('lifeWindow.in') }}</span>
              <div style="display: flex; align-items: center; min-width: 0">
              <span style="display: inline-flex; align-items: center; gap: var(--sp-4); height: 22px"><Icon :name="phaseIcon(e.moment.phase)" /><span>{{ stepTitle(e.moment.step) }}</span><span style="display: inline-flex; align-items: center; gap: var(--sp-4); margin-left: var(--sp-4)"><Icon name="in-cycle" />{{ e.moment.cycle }}</span></span>
              </div>
            </div>
          </div>
        </div>
        <div v-if="i < shown.length - 1" style="height: 1px; background: var(--bd)" />
        </template>
      </div>
      <span v-if="loadingNewer" class="mi-muted" style="padding: var(--sp-12)">{{ $t('lifeWindow.loadingNewer') }}</span>
    </div>
    <div aria-hidden="true" style="position: absolute; top: 36px; right: 0; bottom: 12px; width: 6px; cursor: ew-resize; z-index: var(--z-raised)" @pointerdown.stop.prevent="$emit('drag', $event, 'e')" />
    <div aria-hidden="true" style="position: absolute; left: 0; right: 12px; bottom: 0; height: 6px; cursor: ns-resize; z-index: var(--z-raised)" @pointerdown.stop.prevent="$emit('drag', $event, 's')" />
    <div aria-hidden="true" :title="$t('lifeWindow.resize')" style="position: absolute; right: 0; bottom: 0; width: 12px; height: 12px; cursor: nwse-resize; z-index: var(--z-raised)" @pointerdown.stop.prevent="$emit('drag', $event, 'se')" />
  </div>
</template>
