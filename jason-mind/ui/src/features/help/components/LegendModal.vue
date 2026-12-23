<script setup lang="ts">
import DialogHeader from '@/shared/components/DialogHeader.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { CONCEPT_ICON } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { PHASES, STEPS, STEP_CONCEPT } from '@/features/reasoning/domain/step-catalog'
import { useUiStore } from '@/stores/ui.store'

/** Legenda: o que cada cor e ícone de chip quer dizer (Message, Event, Plan, Intention, Intended means, Goal, Action, Belief). */
const ui = useUiStore()

const ITEMS: { type: string; label: string; badge?: string; desc: string }[] = [
  { type: 'intention', label: 'Intention', badge: '12', desc: 'An <b>intention</b>: a course of action the agent committed to, shown only by its number (#12). The intended means of its stack are listed under it.' },
  { type: 'intendedMeans', label: '+!entregar(42)', badge: '31', desc: 'An <b>intended means</b>: a plan adopted for an event, one level of an intention stack. Its trigger tells what it handles: +!g a goal, +b a belief, -!g a failure.' },
  { type: 'goal', label: '!ir_ate(E)', desc: 'A <b>goal</b> in a plan body (!g, ?g, !!g). It posts an event; the plan chosen for it becomes an intended means.' },
  { type: 'belief', label: 'entregas(2)', desc: 'A <b>belief</b>: something the agent currently holds true about itself or the world, for example entregue(41).' },
  { type: 'message', label: 'achieve entregar(42)', desc: 'A <b>message</b> received from, or sent to, another agent (tell, achieve, askOne...). Here an achieve request.' },
  { type: 'event', label: '+!entregar(42)[source(atendente)]', desc: 'An <b>event</b> selected in the cycle: a belief or goal change such as +!entregar(42), with its source.' },
  { type: 'plan', label: '+!entregar(P) : moto_ok & combustivel(C) & C > 10', desc: 'A <b>plan</b> chosen for the event: its trigger and the context that held true.' },
  { type: 'action', label: '.print("Saindo com o pedido ", P)', desc: 'An <b>action</b> executed in the cycle, such as .print(...) or an environment action.' },
]

/** Os ícones do Reasoning e do Life cycle, por assunto. */
interface Row {
  icon: IconName
  /** Dentro de um círculo, como os selos. */
  round?: boolean
  label: string
  desc: string
}
const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: 'Reasoning phases',
    rows: [
      { icon: 'phase-sense', label: 'Sense', desc: 'The agent reads the percepts and the messages that arrived.' },
      { icon: 'phase-deliberate', label: 'Deliberate', desc: 'It picks an event, finds an applicable plan for it and pushes that plan as an intended means.' },
      { icon: 'phase-act', label: 'Act', desc: 'It picks an intention and runs one deed of the intended means on its top.' },
    ],
  },
  {
    title: 'Reasoning steps',
    rows: STEPS.map((s) => ({ icon: CONCEPT_ICON[STEP_CONCEPT[s.step] ?? 'plan'], label: s.title, desc: s.rule })),
  },
  {
    title: 'Cycles',
    rows: [
      { icon: 'search-cycles', label: 'Search cycles', desc: 'Finds the cycles that contain the text you type, or the ones that ran a given line of code.' },
      { icon: 'relevant-cycles', label: 'Only relevant cycles', desc: 'Shows only the cycles where something happened to the agent.' },
      { icon: 'go-current', label: 'Go to current cycle', desc: 'Goes back to the live cycle after you looked at the past.' },
    ],
  },
  {
    title: 'Watch points',
    rows: [
      { icon: 'eye', label: 'Watching a line', desc: 'A line of the source you chose to watch. The Mind tells you when an agent reaches it, with a link to that cycle.' },
      { icon: 'eye-off', label: 'Not watching', desc: 'Shown on a watched line. Choose it to stop the notices.' },
    ],
  },
  {
    title: 'Messages',
    rows: [
      { icon: 'all-messages', label: 'System chat', desc: 'All the messages between all the agents, in order.' },
      { icon: 'sent-icon', label: 'Sent', desc: 'A message the agent sent. The cycle number leads to the cycle where the other agent read it.' },
      { icon: 'recv-icon', label: 'Received', desc: 'A message the agent received. The cycle number leads to the cycle where the other agent sent it.' },
    ],
  },
  {
    title: 'Chat answers',
    rows: [
      { icon: 'chat', label: 'Colored chips', desc: 'A cycle, belief, intention, event, message, plan or action cited by the answer. Click one to open it in its cycle.' },
      { icon: 'chip-goal', label: 'Code in answers', desc: 'Goals (!g), tests (?t), beliefs (+b) and actions (.act) in the text get the color of the matching chip.' },
      { icon: 'code', label: 'Source references', desc: 'A file with its lines (leader.asl:55–58), or a snippet that exists in the code of an agent, is one neutral chip. Click it to open the Source code of that agent at those lines, highlighted.' },
    ],
  },
  {
    title: 'Icons: what happened',
    rows: [
      { icon: 'verdict-ok', round: true, label: 'Selected', desc: 'The step chose this entity among the candidates.' },
      { icon: 'x-sm', round: true, label: 'Not chosen', desc: 'An option the step did not choose.' },
      { icon: 'badge-new', round: true, label: 'Created or generated', desc: 'The step created it, or one chip generated another (an intended means that triggers an event, an event that opens an intention).' },
      { icon: 'send', round: true, label: 'Sent', desc: 'The agent sent the message. Where the message arrives it is Created.' },
      { icon: 'badge-change', round: true, label: 'Modified', desc: 'The step changed it, or one chip changed another.' },
      { icon: 'chip-action', round: true, label: 'Executed a deed', desc: 'The intended means ran its next deed. It is the only modification with an icon of its own.' },
      { icon: 'badge-removed', round: true, label: 'Removed', desc: 'The step removed it, or one chip removed another.' },
      { icon: 'life-start', label: 'Born', desc: 'Life cycle: the entity was created.' },
      { icon: 'life-end', label: 'Ended', desc: 'Life cycle: the entity ended.' },
    ],
  },
]
</script>

<template>
  <div class="mi-legscrim" @click="ui.legend = false">
    <div role="dialog" aria-label="Legend" class="mi-legend" @click.stop>
      <DialogHeader title="Legend" close-label="Close legend" @close="ui.legend = false" />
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
