<script setup lang="ts">
import { computed } from 'vue'
import { CONCEPT_COLORS, CONCEPT_ICON, chipText, conceptOf } from '@/shared/domain/entities'
import type { ConceptKind } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import ChangeBadge from './ChangeBadge.vue'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import { useSessionStore } from '@/stores/session.store'

/** Chip de uma entidade, na cor do conceito dela; o clique abre o ciclo de vida (Life cycle). */
const props = defineProps<{
  type: string
  id?: string | null
  label: string
  /** Texto antes do nome, dentro do chip (o `agente to agente` de uma mensagem). */
  prefix?: string
  /** Texto depois do nome (o `done`, `achieved`…), mais fraco que ele. */
  suffix?: string
  /** Marca de novo ou de removido neste ciclo. */
  change?: 'new' | 'removed' | null
  /** Mostra o ícone do conceito antes do texto. */
  icon?: boolean
  /** Ícone no lugar do ícone do conceito, para distinguir variações dele (os tipos de crença). */
  iconName?: IconName
  /** Mostra o número da entidade (#id) depois do texto. */
  idBadge?: string | number | null
  selected?: boolean
  static?: boolean
  /** O agente dono da entidade, quando não é o agente aberto (o "All agents" mostra chips de vários). */
  agent?: string
}>()

const lifecycle = useLifecycleStore()
const session = useSessionStore()
const kind = computed<ConceptKind>(() => conceptOf(props.type))
const colors = computed(() => CONCEPT_COLORS[kind.value])
const text = computed(() => chipText(props.type, props.label))
const clickable = computed(() => !props.static && !!props.id && kind.value !== 'plan')

function open(ev: MouseEvent) {
  const owner = props.agent ?? session.selectedAgent
  if (!clickable.value || !props.id || !owner) return
  lifecycle.open({ agent: owner, id: props.id, type: props.type, label: text.value }, { x: ev.clientX, y: ev.clientY })
}
/** Um trigger com anotações (`+pizza(3)[source(self)]`) fica numa linha só: o chip não o quebra, e corta com reticências se faltar espaço. */
const annotated = computed(() => /\[[^\]]*\]$/.test(text.value))
</script>

<template>
  <button type="button" class="mi-belief" :title="clickable ? $t('inspector.lifecycleOf', { kind }) : label" :style="!clickable && { cursor: 'default' }" @click="open">
    <span
      class="mi-bchip"
      :style="{ background: colors.bg, color: colors.fg, ...(annotated ? { maxWidth: '100%' } : {}), ...(icon || idBadge != null || prefix || suffix ? { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)' } : {}), boxShadow: selected ? '0 0 0 2px var(--blue)' : undefined }"
    >
      <Icon v-if="icon" :name="iconName ?? CONCEPT_ICON[kind]" />
      <span v-if="prefix" style="opacity: var(--op-soft); white-space: nowrap">{{ prefix }}</span>
      <span :style="annotated ? { whiteSpace: 'nowrap', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } : undefined">{{ text }}</span>
      <span v-if="suffix" style="opacity: var(--op-dim); white-space: nowrap">{{ suffix }}</span>
      <span v-if="idBadge != null" style="opacity: var(--op-soft); white-space: nowrap; flex-shrink: 0">#{{ idBadge }}</span>
    </span>
    <span v-if="change" class="mi-cbadge"><ChangeBadge :icon="change === 'new' ? 'badge-new' : 'badge-removed'" :label="change === 'new' ? $t('shared.new') : $t('shared.removed')" /></span>
  </button>
</template>
