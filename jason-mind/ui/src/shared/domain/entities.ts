import { formatNumber } from '@/shared/i18n'
import type { IconName } from '@/shared/ui'

/** Conceitos da legenda e as cores de fundo e de texto de cada um (variáveis do tema). */
export type ConceptKind = 'message' | 'event' | 'plan' | 'intention' | 'goal' | 'intendedMeans' | 'action' | 'belief'

export const CONCEPT_COLORS: Record<ConceptKind, { bg: string; fg: string }> = {
  belief: { bg: 'var(--ok-tint)', fg: 'var(--ok)' },
  intention: { bg: 'var(--violet-tint)', fg: 'var(--violet)' },
  goal: { bg: 'var(--pink-tint)', fg: 'var(--pink)' },
  intendedMeans: { bg: 'var(--pink-tint)', fg: 'var(--pink)' },
  event: { bg: 'var(--orange-tint)', fg: 'var(--orange)' },
  message: { bg: 'var(--blue-tint-soft)', fg: 'var(--blue)' },
  plan: { bg: 'var(--warn-tint-strong)', fg: 'var(--warn)' },
  action: { bg: 'var(--danger-tint)', fg: 'var(--danger)' },
}

export const CONCEPT_ICON: Record<ConceptKind, IconName> = {
  message: 'chip-message',
  event: 'chip-event',
  plan: 'chip-plan',
  goal: 'chip-goal',
  intendedMeans: 'chip-intended-means',
  intention: 'chip-intention',
  action: 'chip-action',
  belief: 'chip-belief',
}

/** Converte o tipo de entidade da API no conceito da legenda. */
export function conceptOf(type: string): ConceptKind {
  switch (type) {
    case 'goal':
      return 'goal'
    case 'intendedMeans':
    case 'subgoal':
      return 'intendedMeans'
    case 'message':
    case 'event':
    case 'plan':
    case 'intention':
    case 'action':
    case 'belief':
      return type
    default:
      return 'plan'
  }
}

/** O texto do chip: a intenção aparece só como "Intention" (o número vem no #id) e cada objetivo dela é um chip à parte. */
export const chipText = (type: string, label: string) => (type === 'intention' ? 'Intention' : label)

export function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`
  const units = ['KiB', 'MiB', 'GiB']
  let v = value / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${formatNumber(v, { minimumFractionDigits: v < 10 ? 2 : 1, maximumFractionDigits: v < 10 ? 2 : 1 })} ${units[i]}`
}

export function formatTime(ms: number): string {
  const d = new Date(ms)
  const p = (n: number, k = 2) => String(n).padStart(k, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`
}

/** `source(x)` de uma lista de anotações, sem o envoltório. */
export function annotationSource(annotations: string[]): string | null {
  const s = annotations.find((a) => a.startsWith('source('))
  return s ? s.slice(7, -1) : null
}
