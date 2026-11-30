import type { Candidate, ReasoningStep, StepInput } from '../types/reasoning.types'

/** O passo é uma seleção quando alguma entrada diz se foi escolhida. */
export const isSelection = (step: ReasoningStep) => step.inputs.some((i) => i.chosen !== null)

/** As opções da seleção, com o escolhido marcado. */
export const candidatesOf = (step: ReasoningStep): Candidate[] => step.inputs.filter((i) => i.chosen !== null).map((i) => ({ ...i, chosen: i.chosen === true }))

/** O que o passo só usa, sem escolher. */
export const usedOf = (step: ReasoningStep): StepInput[] => step.inputs.filter((i) => i.chosen === null)
