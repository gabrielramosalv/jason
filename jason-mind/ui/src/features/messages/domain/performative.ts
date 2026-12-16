import { CONCEPT_COLORS } from '@/shared/domain/entities'
import type { ConceptKind } from '@/shared/domain/entities'

/** A cor muda com o que a mensagem faz: informar (tell) vira crença, pedir um objetivo (achieve) vira intenção. */
const PERFORMATIVE_KIND: Record<string, ConceptKind> = { tell: 'belief', untell: 'belief', tellhow: 'plan', untellhow: 'plan', achieve: 'intention', unachieve: 'intention' }

export const performativeColors = (performative: string) => CONCEPT_COLORS[PERFORMATIVE_KIND[performative.toLowerCase()] ?? 'message']
