import { t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import { deedConcept } from '@/shared/domain/deeds'
import { describeEntry } from '@/features/lifecycle/domain/entry-text'
import type { LifecycleEntry } from '@/features/lifecycle/types/lifecycle.types'
import type { GraphEdge, GraphNode } from './reasoning-graph'
import type { ReasoningStep } from '../types/reasoning.types'

/** Uma entidade mostrada sob a frase de um quadro, como o Life cycle mostra "generated", "modified" e "by". */
export interface FlowRow {
  /** `generated`, `modified`, `removed` ou `by`; nulo quando o chip vem sozinho. */
  verb: string | null
  type: string
  id: string | null
  label: string
  badge: string | null
}

/** O que um quadro do Flow diz: a frase do Life cycle e as entidades envolvidas. */
export interface FlowText {
  text: string
  rows: FlowRow[]
}

/** A escolha de cada tipo de entidade, com as palavras que o Life cycle usa para ela. */
const CHOSEN: Record<string, MessageKey> = {
  message: 'reasoning.chosen.message',
  event: 'reasoning.chosen.event',
  intention: 'reasoning.chosen.intention',
  plan: 'reasoning.chosen.plan',
}

/** Os códigos do servidor que o Life cycle conhece, deduzidos do tipo da entidade e do passo (o Reasoning não traz o código). */
const START_CODE: Record<string, string> = {
  'message@PERCEIVE': 'MESSAGE_RECEIVED',
  'belief@PERCEIVE': 'BELIEF_PERCEIVED',
  'event@PERCEIVE': 'EVENT_TRIGGERED_BY_PERCEPTION',
}
const END_CODE: Record<string, string> = {
  'message@PROCESS_MESSAGES': 'MESSAGE_READ',
  'belief@PERCEIVE': 'BELIEF_REMOVED_BY_ENVIRONMENT',
  'event@ADD_INTENDED_MEANS': 'EVENT_HANDLED',
  'event@FIND_OPTION': 'EVENT_DISCARDED',
  'intention@CLEAR_INTENTION': 'INTENTION_CLEARED',
}
const EFFECT_CODE: Record<string, string> = {
  'message>belief>GENERATES': 'MESSAGE_GENERATED_BELIEF',
  'message>event>GENERATES': 'MESSAGE_GENERATED_EVENT',
  'message>belief>MODIFIES': 'MESSAGE_MODIFIED_BELIEF',
  'event>intention>GENERATES': 'EVENT_GENERATED_INTENTION',
  'event>intendedMeans>GENERATES': 'EVENT_GENERATED_SUBGOAL',
}

const entry = (step: ReasoningStep, partial: Partial<LifecycleEntry> & Pick<LifecycleEntry, 'kind'>): LifecycleEntry => ({
  sequence: 0,
  code: null,
  timeline: null,
  value: null,
  cause: null,
  entity: null,
  into: null,
  moment: { cycle: 0, iteration: step.iteration, phase: step.phase, step: step.step, ordinal: step.ordinal },
  ...partial,
})

const rowOf = (node: GraphNode | undefined, verb: string | null): FlowRow[] =>
  node?.kind === 'chip' ? [{ verb, type: node.chip.entityType, id: node.chip.id, label: node.chip.text, badge: node.chip.badge }] : []

/**
 * O texto de um quadro do Flow, escrito com as frases do Life cycle (as mesmas de `describeEntry`): a etapa que age sobre um
 * chip usa a frase da entidade ("Selected to be handled", "Created"), e um chip que age sobre outro usa a do efeito
 * ("Started a new intention"), com as entidades abaixo, como "generated" e "by" no Life cycle.
 */
export function flowText(edge: GraphEdge | undefined, node: GraphNode | undefined, nodes: readonly GraphNode[]): FlowText {
  if (!edge) return { text: node?.kind === 'step' ? node.title : node?.kind === 'chip' ? node.chip.text : '', rows: [] }
  const source = nodes.find((n) => n.id === edge.source)
  const target = nodes.find((n) => n.id === edge.target)
  const at = edge.badge?.at
  if (!at || target?.kind !== 'chip') return { text: target?.kind === 'step' ? target.title : '', rows: [] }
  const type = at.entity.type
  const change = at.step.changed.find((c) => c.id === at.entity.id)

  if (edge.role === 'chosen') return { text: t(CHOSEN[type] ?? 'reasoning.chosen.default'), rows: rowOf(target, null) }

  if (source?.kind === 'step') {
    const key = `${type}@${at.step.step}`
    if (at.kind === 'START') return { text: describeEntry(entry(at.step, { kind: 'START', code: START_CODE[key] ?? null }), type), rows: rowOf(target, null) }
    if (at.kind === 'END') return { text: describeEntry(entry(at.step, { kind: 'END', code: END_CODE[key] ?? null }), type), rows: rowOf(target, null) }
    const text = describeEntry(entry(at.step, { kind: 'CHANGE', timeline: change?.timeline ?? null, value: change?.value ?? null, deed: change?.deed ?? null }), type)
    // o intended means que executa um deed: "Executed", o chip do deed e quem o executou
    if (change?.deed) return { text, rows: [{ verb: t('reasoning.verb.executed'), type: deedConcept(change.deed.type), id: null, label: change.deed.content, badge: null }, ...rowOf(target, t('reasoning.verb.by'))] }
    return { text, rows: rowOf(target, null) }
  }

  // um chip age sobre outro: o efeito, na frase de quem agiu
  const kind = at.kind === 'START' ? 'GENERATES' : at.kind === 'END' ? 'REMOVES' : 'MODIFIES'
  const actorType = source?.kind === 'chip' ? source.chip.entityType : ''
  const effect = entry(at.step, {
    kind,
    code: EFFECT_CODE[`${actorType}>${type}>${kind}`] ?? null,
    timeline: kind === 'MODIFIES' ? (change?.timeline ?? null) : null,
    value: kind === 'MODIFIES' ? (change?.value ?? null) : null,
    entity: { type, id: at.entity.id, label: at.entity.label },
  })
  const verb = kind === 'GENERATES' ? t('reasoning.verb.generated') : kind === 'REMOVES' ? t('reasoning.verb.removed') : t('reasoning.verb.modified')
  return { text: describeEntry(effect, actorType), rows: [...rowOf(target, verb), ...rowOf(source, t('reasoning.verb.by'))] }
}
