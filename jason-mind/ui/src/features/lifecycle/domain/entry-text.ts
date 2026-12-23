import { enumLabel, t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import { numericId } from '@/shared/domain/ids'
import type { LifecycleEntry } from '../types/lifecycle.types'

/**
 * Texto de cada entrada do Life cycle, escrito para quem lê o histórico de uma entidade.
 * Vem do código que o servidor já dá à ocorrência (`code`) e, sem código, da linha do tempo que mudou e do
 * valor novo; os efeitos (gerou, modificou, removeu) dependem do tipo da entidade afetada.
 */

/** Como cada tipo de entidade aparece no meio de uma frase, com o artigo. */
const THING: Record<string, MessageKey> = {
  belief: 'lc.thing.belief',
  event: 'lc.thing.event',
  intention: 'lc.thing.intention',
  intendedMeans: 'lc.thing.intendedMeans',
  subgoal: 'lc.thing.subgoal',
  message: 'lc.thing.message',
  plan: 'lc.thing.plan',
  action: 'lc.thing.action',
  timer: 'lc.thing.timer',
}
const thing = (type: string | undefined) => t(THING[type ?? ''] ?? 'lc.thing.entity')

/** `SELECTED_INTENTION` vira `selected intention`. */
const words = (value: string) => enumLabel(value)


/** O que cada código do servidor quer dizer para a entidade que o recebeu. */
function byCode(code: string, e: LifecycleEntry): string | null {
  switch (code) {
    case 'BELIEF_PERCEIVED':
      return t('lc.perceivedInTheEnvironment')
    case 'BELIEF_ADDED_BY_MESSAGE':
      return t('lc.learnedMessage')
    case 'BELIEF_ADDED_BY_INTENTION':
      return t('lc.addedByAnIntendedMeans')
    case 'BELIEF_REMOVED_BY_ENVIRONMENT':
      return t('lc.noLongerPerceivedRemovedFrom')
    case 'BELIEF_REMOVED_BY_INTENTION':
      return t('lc.removedByAnIntendedMeans')
    case 'MESSAGE_RECEIVED':
      return t('lc.receivedByTheAgent')
    case 'MESSAGE_READ':
      return t('lc.readAndProcessed')
    case 'EVENT_TRIGGERED_BY_PERCEPTION':
      return t('lc.triggeredByAChangeIn')
    case 'EVENT_TRIGGERED_BY_MESSAGE':
      return t('lc.triggeredMessage')
    case 'EVENT_TRIGGERED_BY_INTENTION':
      return t('lc.triggeredByAnIntendedMeans')
    case 'EVENT_TRIGGERED_BY_FAILURE':
      return t('lc.triggeredByAFailure')
    case 'EVENT_TRIGGERED_BY_ACTION_FAILURE':
      return t('lc.triggeredByAnActionThat')
    case 'EVENT_SELECTED':
      return t('lc.selectedToBeHandled')
    case 'EVENT_NO_APPLICABLE_PLAN':
      return t('lc.noApplicablePlanWasFound')
    case 'EVENT_HANDLED':
      return t('lc.handledAPlanWasChosen')
    case 'EVENT_INTENTION_CONTINUED':
      return t('lc.handledTheIntentionWaitingFor')
    case 'EVENT_GOAL_FAILED':
      return t('lc.goalFailedNoPlanCould')
    case 'EVENT_DISCARDED':
      return t('lc.discardedNoPlanWasInterested')
    case 'INTENTION_CREATED':
      return t('lc.created')
    case 'INTENTION_CLEARED':
      return t('lc.finishedAndCleared')
    case 'INTENTION_SELECTED':
      return t('lc.selectedToRunInThis')
    case 'INTENTION_WAITING_EVENT':
      return t('lc.waitingForAnEventTo')
    case 'INTENTION_WAITING':
      return t('lc.waiting')
    case 'INTENTION_BACK_IN_QUEUE':
      return t('lc.backInTheQueueOf')
    case 'INTENTION_WAITING_ACTION':
      return t('lc.waitingForAnActionTo')
    case 'INTENTION_SUSPENDED':
      return t('lc.suspended')
    case 'INTENTION_SUBGOAL_PUSHED':
      return t('lc.pushedAnIntendedMeans')
    case 'MESSAGE_GENERATED_BELIEF':
      return t('lc.addedABeliefToThe')
    case 'MESSAGE_GENERATED_EVENT':
      return t('lc.triggeredAnEvent')
    case 'MESSAGE_MODIFIED_BELIEF':
      return t('lc.updatedABelief')
    case 'EVENT_GENERATED_INTENTION':
      return t('lc.startedANewIntention')
    case 'EVENT_GENERATED_SUBGOAL':
      return t('lc.pushedAnIntendedMeansOn')
    case 'EVENT_GENERATED_FAILURE_EVENT':
      return t('lc.triggeredAFailureEvent')
    case 'EVENT_REQUEUED':
      return t('lc.putBackAsANew')
    default:
      return null
  }
}

/** O resultado chega como `SUCCESS`, `FAILURE` ou `FAILURE <motivo>`. */
function resultText(value: string): string {
  if (!value) return t('lc.noResult')
  if (value === 'SUCCESS') return t('lc.actionSucceeded')
  if (value === 'FAILURE') return t('lc.actionFailed')
  if (value.startsWith('FAILURE ')) return t('lc.actionFailedWith', { reason: value.slice('FAILURE '.length) })
  return t('lc.result', { value })
}

/** Mudança de uma linha do tempo sem código: o texto depende de qual linha mudou e do valor novo. */
function byTimeline(e: LifecycleEntry): string {
  const value = e.value ?? ''
  switch (e.timeline) {
    case 'place':
      if (value === 'QUEUE') return t('lc.putInTheEventQueue')
      if (value === 'PENDING') return t('lc.setAsideAsAPending')
      if (value === 'SELECTED') return t('lc.selectedToBeHandled')
      if (value === 'NONE') return t('lc.leftTheQueueOfRunning')
      if (value === 'RUNNING') return t('lc.backInTheQueueOf')
      if (value === 'SELECTED_INTENTION') return t('lc.selectedToRunInThis')
      if (value === 'PENDING_INTENTIONS') return t('lc.waiting')
      return t('lc.movedTo', { value: words(value) })
    case 'state':
      if (value === 'NO_APPLICABLE') return t('lc.noApplicablePlanWasFound')
      if (value === 'SELECTED') return t('lc.selectedToBeHandled')
      if (value === 'PENDING') return t('lc.waitingToBeHandled')
      return t('lc.nowValue', { value: words(value) })
    case 'waitingOn':
      if (!value || value === 'null') return t('lc.stoppedWaiting')
      if (/^e\d+$/.test(value)) return t('lc.waitingForAnEventTo')
      if (/^a\d+$/.test(value)) return t('lc.waitingForAnActionTo')
      return t('lc.waitingFor', { value })
    case 'suspended':
      return value === 'true' ? t('lc.suspended') : t('lc.resumed')
    case 'currentDeed': {
      // com o deed derivado pela API a frase é "Executed" e o deed aparece num chip
      if (e.deed) return t('lc.executed')
      const n = Number(value)
      return Number.isInteger(n) ? t('lc.deedOf', { n: n + 1 }) : t('lc.executingThePlan')
    }
    case 'annotations':
      return value ? t('lc.annotations', { value }) : t('lc.noAnnotations')
    case 'sources':
      return value ? t('lc.sources', { value }) : t('lc.noSources')
    case 'result':
      return resultText(value)
    case 'stack':
      return t('lc.pushedAnIntendedMeans')
    default:
      if (!e.timeline) return t('lc.changed')
      return value ? t('lc.timelineNow', { name: words(e.timeline), value }) : t('lc.timelineEmpty', { name: words(e.timeline) })
  }
}

/** O que o efeito fez à intenção, pelo campo que mudou e pelo valor novo (a janela mostra a intenção logo abaixo). */
function effectOnIntention(e: LifecycleEntry): string {
  const value = e.value ?? ''
  switch (e.timeline) {
    case 'place':
      if (value === 'RUNNING') return t('lc.putTheIntentionBackIn')
      if (value === 'NONE') return t('lc.tookTheIntentionOutOf')
      if (value === 'SELECTED_INTENTION') return t('lc.gaveTheIntentionTheTurn')
      if (value === 'PENDING_INTENTIONS') return t('lc.madeTheIntentionWait')
      return t('lc.movedIntention', { value: words(value) })
    case 'waitingOn':
      if (!value || value === 'null') return t('lc.releasedTheIntentionFromIts')
      if (/^e\d+$/.test(value)) return t('lc.madeTheIntentionWaitFor')
      if (/^a\d+$/.test(value)) return t('lc.madeTheIntentionWaitFor2')
      return t('lc.madeWaitFor', { value })
    case 'suspended':
      return value === 'true' ? t('lc.suspendedTheIntention') : t('lc.resumedTheIntention')
    default:
      return t('lc.changedTheIntention')
  }
}

/** Efeito sobre outra entidade sem código próprio: a frase vem do tipo da entidade afetada e do que mudou nela. */
function byEffect(e: LifecycleEntry): string {
  const type = e.entity?.type
  switch (e.kind) {
    case 'GENERATES':
      if (type === 'message') return t('lc.sentAMessage')
      if (type === 'action') return t('lc.requestedAnAction')
      if (type === 'event') return t('lc.triggeredAnEvent')
      if (type === 'belief') return t('lc.addedABelief')
      return t('lc.startedThing', { thing: thing(type) })
    case 'MODIFIES':
      if (type === 'intention') return effectOnIntention(e)
      if (type === 'belief') {
        if (e.timeline === 'annotations') return t('lc.changedTheAnnotationsOfA')
        if (e.timeline === 'sources') return t('lc.changedTheSourcesOfA')
        return t('lc.updatedABelief')
      }
      if (type === 'intendedMeans' || type === 'subgoal') {
        const n = Number(e.value)
        if (e.deed) return t('lc.executed')
        return e.timeline === 'currentDeed' && Number.isInteger(n) ? t('lc.movedDeed', { n: n + 1 }) : t('lc.changedAnIntendedMeans')
      }
      return t('lc.changedThing', { thing: thing(type) })
    case 'REMOVES':
      if (type === 'belief') return t('lc.removedABelief')
      if (type === 'event') return t('lc.droppedAnEvent')
      if (type === 'intendedMeans' || type === 'subgoal') return t('lc.endedAnIntendedMeans')
      return t('lc.removedThing', { thing: thing(type) })
    default:
      return t('lc.changed')
  }
}

/** Começo e fim sem código: depende do tipo da entidade dona da janela e de a entidade vir da carga do programa. */
function byOwner(e: LifecycleEntry, ownerType: string): string {
  const start = e.kind === 'START'
  const loaded = start && e.moment.step === 'INITIAL_LOAD'
  switch (ownerType) {
    case 'belief':
      return loaded ? t('lc.loadedWithTheProgram') : start ? t('lc.addedToTheBeliefBase') : t('lc.removedFromTheBeliefBase')
    case 'message':
      return start ? t('lc.sent') : 'Discarded'
    case 'event':
      return loaded ? t('lc.triggeredByTheProgramLoad') : start ? t('lc.triggered') : t('lc.ended')
    case 'intention':
      return start ? t('lc.created') : 'Finished'
    case 'intendedMeans':
      return start ? t('lc.startedAPlanWasChosen') : t('lc.finishedItsPlanEnded')
    case 'plan':
      return loaded ? t('lc.loadedWithTheProgram') : start ? t('lc.addedToThePlanLibrary') : t('lc.removedFromThePlanLibrary')
    default:
      return start ? t('lc.started') : t('lc.ended')
  }
}

const sameMoment = (a: LifecycleEntry, b: LifecycleEntry) =>
  a.moment.cycle === b.moment.cycle && a.moment.iteration === b.moment.iteration && a.moment.step === b.moment.step && a.moment.ordinal === b.moment.ordinal

/**
 * Entrada de contabilidade que só repete outra do mesmo momento e da mesma entidade, e por isso não aparece na lista:
 * o evento `state` selecionado (o `place` já diz), a intenção que sai da fila quando passa a esperar (a espera já diz) e a
 * que deixa de esperar quando volta à fila (a volta já diz).
 */
export function isRedundant(e: LifecycleEntry, all: readonly LifecycleEntry[]): boolean {
  if (e.kind !== 'CHANGE' && e.kind !== 'MODIFIES') return false
  const value = e.value ?? ''
  const mates = all.filter((o) => o !== e && sameMoment(o, e) && (o.entity?.id ?? '') === (e.entity?.id ?? '') && (o.kind === 'CHANGE' || o.kind === 'MODIFIES'))
  if (e.timeline === 'state' && value === 'SELECTED') return mates.some((o) => o.timeline === 'place' && o.value === 'SELECTED')
  if (e.timeline === 'place' && value === 'NONE') return mates.some((o) => o.timeline === 'waitingOn' && !!o.value && o.value !== 'null')
  if (e.timeline === 'waitingOn' && (!value || value === 'null')) return mates.some((o) => o.timeline === 'place' && o.value === 'RUNNING')
  // esperar por algo (um evento, uma ação) já diz que a intenção foi para os pendentes
  if (e.timeline === 'place' && value === 'PENDING_INTENTIONS') return mates.some((o) => o.timeline === 'waitingOn' && !!o.value && o.value !== 'null')
  return false
}

/** O rótulo da linha que mostra a entidade para a qual o valor aponta: o que a intenção espera ou o intended means que empilhou. */
export function valueEntityLabel(e: LifecycleEntry): string | null {
  if (!e.valueEntity) return null
  if (e.timeline === 'waitingOn') return t('lc.waitingOn')
  if (e.timeline === 'stack') return t('lc.pushed')
  return t('lc.now')
}

/** O título da entrada: o que aconteceu, com os dados da própria ocorrência. `ownerType` é o tipo da entidade da janela. */
export function describeEntry(e: LifecycleEntry, ownerType: string): string {
  const coded = e.code ? byCode(e.code, e) : null
  if (coded) return coded
  if (e.kind === 'GENERATES' || e.kind === 'MODIFIES' || e.kind === 'REMOVES') return byEffect(e)
  if (e.kind === 'CHANGE') return byTimeline(e)
  if (e.kind === 'START' || e.kind === 'END') return byOwner(e, ownerType)
  return e.kind
}
