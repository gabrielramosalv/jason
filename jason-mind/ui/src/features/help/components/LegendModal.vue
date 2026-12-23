<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/shared/i18n'
import DialogHeader from '@/shared/components/DialogHeader.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { PHASES, STEPS, STEP_CONCEPT } from '@/features/reasoning/domain/step-catalog'
import { useUiStore } from '@/stores/ui.store'

/** Legenda: o que cada cor e ícone de chip quer dizer (Message, Event, Plan, Intention, Intended means, Goal, Action, Belief). */
const ui = useUiStore()

const ITEMS = computed<{ type: string; label: string; badge?: string; desc: string }[]>(() => [
  { type: 'intention', label: 'Intention', badge: '12', desc: t('legend.d.anIntentionACourse') },
  { type: 'intendedMeans', label: '+!entregar(42)', badge: '31', desc: t('legend.d.anIntendedMeansA') },
  { type: 'goal', label: '!ir_ate(E)', desc: t('legend.d.aGoalInA') },
  { type: 'belief', label: 'entregas(2)', desc: t('legend.d.aBeliefSomethingThe') },
  { type: 'message', label: 'achieve entregar(42)', desc: t('legend.d.aMessageReceivedFrom') },
  { type: 'event', label: '+!entregar(42)[source(atendente)]', desc: t('legend.d.anEventSelectedIn') },
  { type: 'plan', label: '+!entregar(P) : moto_ok & combustivel(C) & C > 10', desc: t('legend.d.aPlanChosenFor') },
  { type: 'action', label: '.print("Saindo com o pedido ", P)', desc: t('legend.d.anActionExecutedIn') },
])

/** Os ícones do Reasoning e do Life cycle, por assunto. */
interface Row {
  icon: IconName
  /** Dentro de um círculo, como os selos. */
  round?: boolean
  label: string
  desc: string
}
const SECTIONS = computed<{ title: string; rows: Row[] }[]>(() => [
  {
    title: t('legend.t.reasoningPhases'),
    rows: [
      { icon: 'phase-sense', label: t('legend.l.sense'), desc: t('legend.d.theAgentReadsThe') },
      { icon: 'phase-deliberate', label: t('legend.l.deliberate'), desc: t('legend.d.itPicksAnEvent') },
      { icon: 'phase-act', label: t('legend.l.act'), desc: t('legend.d.itPicksAnIntention') },
    ],
  },
  {
    title: t('legend.t.reasoningSteps'),
    rows: STEPS.map((s) => ({ icon: CONCEPT_ICON[STEP_CONCEPT[s.step] ?? 'plan'], label: s.title, desc: s.rule })),
  },
  {
    title: t('legend.t.cycles'),
    rows: [
      { icon: 'search-cycles', label: t('legend.l.searchCycles'), desc: t('legend.d.findsTheCyclesThat') },
      { icon: 'relevant-cycles', label: t('legend.l.onlyRelevantCycles'), desc: t('legend.d.showsOnlyTheCycles') },
      { icon: 'go-current', label: t('legend.l.goToCurrentCycle'), desc: t('legend.d.goesBackToThe') },
    ],
  },
  {
    title: t('legend.t.watchPoints'),
    rows: [
      { icon: 'eye', label: t('legend.l.watchingALine'), desc: t('legend.d.aLineOfThe') },
      { icon: 'eye-off', label: t('legend.l.notWatching'), desc: t('legend.d.shownOnAWatched') },
    ],
  },
  {
    title: t('legend.t.messages'),
    rows: [
      { icon: 'all-messages', label: t('legend.l.systemChat'), desc: t('legend.d.allTheMessagesBetween') },
      { icon: 'sent-icon', label: t('legend.l.sent'), desc: t('legend.d.aMessageTheAgent') },
      { icon: 'recv-icon', label: t('legend.l.received'), desc: t('legend.d.aMessageTheAgent2') },
    ],
  },
  {
    title: t('legend.t.chatAnswers'),
    rows: [
      { icon: 'chat', label: t('legend.l.coloredChips'), desc: t('legend.d.aCycleBeliefIntention') },
      { icon: 'chip-goal', label: t('legend.l.codeInAnswers'), desc: t('legend.d.goalsGTestsT') },
      { icon: 'code', label: t('legend.l.sourceReferences'), desc: t('legend.d.aFileWithIts') },
    ],
  },
  {
    title: t('legend.t.iconsWhatHappened'),
    rows: [
      { icon: 'verdict-ok', round: true, label: t('legend.l.selected'), desc: t('legend.d.theStepChoseThis') },
      { icon: 'x-sm', round: true, label: t('legend.l.notChosen'), desc: t('legend.d.anOptionTheStep') },
      { icon: 'badge-new', round: true, label: t('legend.l.createdOrGenerated'), desc: t('legend.d.theStepCreatedIt') },
      { icon: 'send', round: true, label: t('legend.l.sent'), desc: t('legend.d.theAgentSentThe') },
      { icon: 'badge-change', round: true, label: t('legend.l.modified'), desc: t('legend.d.theStepChangedIt') },
      { icon: 'chip-action', round: true, label: t('legend.l.executedADeed'), desc: t('legend.d.theIntendedMeansRan') },
      { icon: 'badge-removed', round: true, label: t('legend.l.removed'), desc: t('legend.d.theStepRemovedIt') },
      { icon: 'life-start', label: t('legend.l.born'), desc: t('legend.d.lifeCycleTheEntity') },
      { icon: 'life-end', label: t('legend.l.ended'), desc: t('legend.d.lifeCycleTheEntity2') },
    ],
  },
])
</script>

<template>
  <div class="mi-legscrim" @click="ui.legend = false">
    <div role="dialog" :aria-label="$t('header.legend')" class="mi-legend" @click.stop>
      <DialogHeader :title="$t('header.legend')" :close-label="$t('common.closeLegend')" @close="ui.legend = false" />
      <div style="overflow: auto; padding: 0 var(--sp-12) var(--sp-12); display: flex; flex-direction: column; gap: var(--sp-12)">
        <div v-for="it in ITEMS" :key="it.type" style="flex-shrink: 0; display: flex; align-items: center; gap: var(--sp-16); min-height: 28px">
          <span style="width: 230px; flex-shrink: 0; min-width: 0; display: flex; align-items: center"><EntityChip :type="it.type" :label="it.label" :id-badge="it.badge ?? null" icon static /></span>
          <span style="flex: 1; min-width: 0; font-size: var(--fs-body); line-height: var(--lh-body); color: var(--text-muted)" v-html="it.desc" />
        </div>
        <template v-for="sec in SECTIONS" :key="sec.title">
          <strong style="flex-shrink: 0; margin-top: var(--sp-8); font-size: var(--fs-body); font-weight: var(--fw-strong)">{{ sec.title }}</strong>
          <div v-for="r in sec.rows" :key="sec.title + r.label" style="flex-shrink: 0; display: flex; align-items: center; gap: var(--sp-16); min-height: 28px">
            <span style="width: 230px; flex-shrink: 0; min-width: 0; display: flex; align-items: center; gap: var(--sp-8); font-size: var(--fs-body)">
              <span style="display: inline-grid; place-items: center; width: 20px; height: 20px"><Icon :name="r.icon" /></span>{{ r.label }}
            </span>
            <span style="flex: 1; min-width: 0; font-size: var(--fs-body); line-height: var(--lh-body); color: var(--text-muted)">{{ r.desc }}</span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>
