import type { DeedRef } from '@/shared/domain/deeds'

export interface Moment {
  cycle: number
  iteration: number
  phase: string
  step: string
  ordinal: number
}

export interface LifecycleCause {
  by?: { type: string; id: string; label: string; sender?: string | null } | null
  sender?: string | null
  location?: { plan: string | null; deed: number | null; line: number | null } | null
}

export interface EntityLabel {
  type: string
  id: string
  label: string
}

export type LifecycleKind = 'START' | 'CHANGE' | 'END' | 'GENERATES' | 'MODIFIES' | 'REMOVES'

export interface LifecycleEntry {
  sequence: number
  kind: LifecycleKind
  code: string | null
  timeline: string | null
  value: string | null
  moment: Moment
  cause: LifecycleCause | null
  entity: EntityLabel | null
  into: EntityLabel | null
  /** A entidade para a qual o valor novo aponta (o evento que a intenção espera, o objetivo empilhado). */
  valueEntity?: EntityLabel | null
  /** O deed que o intended means executou, quando a entrada é a mudança do `currentDeed`. */
  deed?: DeedRef | null
}

export interface LifecycleResponse {
  id: string
  type: string
  label: string
  /** Quem enviou, quando a entidade é uma mensagem. */
  sender?: string | null
  /** Quem recebeu, quando a entidade é uma mensagem. */
  receiver?: string | null
  entries: LifecycleEntry[]
  nextCursor: number | string | null
}
