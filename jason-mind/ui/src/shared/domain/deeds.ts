/** O deed de um plano que um intended means executou, como a API o deriva da mudança do `currentDeed`. */
export interface DeedRef {
  index: number
  type: string
  content: string
  line: number | null
  /** O plano de cujo corpo é o deed. */
  planId: string
}

/** O conceito (cor e ícone do chip) de cada tipo de deed: ação, objetivo, crença. */
export function deedConcept(type: string): string {
  if (type === 'ACTION' || type === 'INTERNAL_ACTION') return 'action'
  if (type.startsWith('ACHIEVE') || type === 'TEST') return 'goal'
  if (type.includes('BELIEF')) return 'belief'
  return 'action'
}
