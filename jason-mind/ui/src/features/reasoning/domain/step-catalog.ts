import { enumLabel, t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import type { ConceptKind } from '@/shared/domain/entities'
import type { PhaseName } from '../types/reasoning.types'

export interface StepInfo {
  step: string
  phase: PhaseName
  title: string
  /** O que o passo faz, para o cartão de explicação. */
  rule: string
  /** Texto do passo vazio. */
  idle: string
}

/** Os 9 passos do ciclo em três fases, na ordem em que o diagrama os mostra. */
export const STEPS: StepInfo[] = [
  { step: 'PERCEIVE', phase: 'SENSE', title: 'Perceive environment', get idle() { return t('step.noChanges') }, get rule() { return t('step.readsThePerceptsOfThe') } },
  { step: 'PROCESS_MESSAGES', phase: 'SENSE', title: 'Read message', get idle() { return t('step.noMessage') }, get rule() { return t('step.takesTheMessagesOfThe') } },
  { step: 'SELECT_EVENT', phase: 'DELIBERATE', title: 'Select event', get idle() { return t('step.noEvent') }, get rule() { return t('step.takesTheOldestPendingEvent') } },
  { step: 'FIND_OPTION', phase: 'DELIBERATE', title: 'Select plan', get idle() { return t('step.noPlanNeeded') }, get rule() { return t('step.looksForTheRelevantPlans') } },
  { step: 'ADD_INTENDED_MEANS', phase: 'DELIBERATE', title: 'Push intended means', get idle() { return t('step.nothingToPush') }, get rule() { return t('step.pushesTheChosenPlanWith') } },
  { step: 'PROCESS_ACTIONS', phase: 'ACT', title: 'Handle action result', get idle() { return t('step.noActionReturned') }, get rule() { return t('step.readsTheResultOfAn') } },
  { step: 'SELECT_INTENTION', phase: 'ACT', title: 'Select intention', get idle() { return t('step.noneEligible') }, get rule() { return t('step.picksTheNextIntentionOf') } },
  { step: 'EXECUTE_INTENTION', phase: 'ACT', title: 'Execute intention', get idle() { return t('step.noIntentionToExecute') }, get rule() { return t('step.runsTheNextDeedOf') } },
  { step: 'CLEAR_INTENTION', phase: 'ACT', title: 'Clear intention', get idle() { return t('step.nothingToClear') }, get rule() { return t('step.removesThePlanThatFinished') } },
]

/** A entidade de que cada passo trata: o ícone e a cor dela identificam o passo. */
export const STEP_CONCEPT: Record<string, ConceptKind> = {
  PERCEIVE: 'belief',
  PROCESS_MESSAGES: 'message',
  SELECT_EVENT: 'event',
  FIND_OPTION: 'plan',
  ADD_INTENDED_MEANS: 'intendedMeans',
  PROCESS_ACTIONS: 'action',
  SELECT_INTENTION: 'intention',
  EXECUTE_INTENTION: 'intendedMeans',
  CLEAR_INTENTION: 'intention',
}

export const PHASES: { phase: PhaseName; title: string; icon: 'phase-sense' | 'phase-deliberate' | 'phase-act' }[] = [
  { phase: 'SENSE', title: 'Sense', icon: 'phase-sense' },
  { phase: 'DELIBERATE', title: 'Deliberate', icon: 'phase-deliberate' },
  { phase: 'ACT', title: 'Act', icon: 'phase-act' },
]

const RULES: Record<string, MessageKey> = {
  SELECT_EVENT_FIFO: 'step.takesTheOldestPendingEvent2',
  SELECT_INTENTION_ROUND_ROBIN: 'step.takesTheNextIntentionOf',
  SELECT_MESSAGE_FIFO: 'step.takesTheOldestMessageOf',
  SELECT_MESSAGE_CUSTOM: 'step.selectionByACustomFunction',
  PLAN_FIRST_FOUND: 'step.applicableAndSelectedTheFirst',
  PLAN_NOT_EVALUATED: 'step.notEvaluatedAnEarlierPlan',
}

export function ruleText(code: string | null): string | null {
  if (!code) return null
  return RULES[code] ? t(RULES[code]) : enumLabel(code)
}

/** Os passos que não são da máquina do Jason (a API os registra, o diagrama de passos não os desenha). */
const OUTSIDE_TITLES: Record<string, MessageKey> = {
  INITIAL_LOAD: 'step.loadProgram',
  CYCLE_START_TASKS: 'step.startOfCycleTasks',
  OUT_OF_CYCLE: 'step.outsideTheCycle',
}

/** O nome do passo na UI, o mesmo no Reasoning e no Life cycle; os passos fora do catálogo (carga, tarefas do início do ciclo, fora do ciclo) saem do código. */
export function stepTitle(step: string): string {
  const known = STEPS.find((s) => s.step === step)?.title ?? (OUTSIDE_TITLES[step] ? t(OUTSIDE_TITLES[step]) : undefined)
  if (known) return known
  const words = step.toLowerCase().replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
