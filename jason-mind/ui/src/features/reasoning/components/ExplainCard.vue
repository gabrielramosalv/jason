<script setup lang="ts">
import { computed } from 'vue'
import { CONCEPT_COLORS } from '@/shared/domain/entities'
import { t as i18nT } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
import { Icon } from '@/shared/ui'
import type { Plan } from '@/features/inspector/types/state.types'
import { contextTerm } from '../domain/plan-text'
import type { StepInfo } from '../domain/step-catalog'
import { ruleText } from '../domain/step-catalog'
import type { StepChip } from '../domain/step-chips'
import type { PlanTerm } from '../types/reasoning.types'

/** O conteúdo da explicação de um chip: o status (escolhido ou não), o porquê e, num plano, cada termo do contexto. */
const props = defineProps<{ chip: StepChip; step: StepInfo; plans?: ReadonlyMap<string, Plan> }>()

const colors = computed(() => CONCEPT_COLORS[props.chip.kind])
const terms = computed<PlanTerm[]>(() => props.chip.candidate?.terms ?? [])
const rule = computed(() => ruleText(props.chip.candidate?.rule ?? null))
const verdictIcon = (v: string) => (v === 'TRUE' ? 'verdict-ok' : v === 'FALSE' ? 'verdict-no' : 'verdict-skip')
const noteOf = (t: PlanTerm) => t.bindings.map((b) => `${b.name} = ${b.value}`).join(', ')
const plan = computed(() => (props.chip.id ? props.plans?.get(props.chip.id) : undefined))
/** O termo como está escrito no plano; sem o programa carregado, só o número dele. */
const termText = (t: PlanTerm) => (plan.value ? contextTerm(plan.value, t.index) : null) ?? i18nT('reasoning.term', { n: t.index + 1 })
const verdictText = (t: PlanTerm) => i18nT(`reasoning.verdict.${t.verdict}` as MessageKey)
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: var(--sp-12)">
    <div style="display: flex; align-items: center; gap: var(--sp-8); min-width: 0">
      <span :style="{ minWidth: 0, overflowWrap: 'anywhere', padding: 'var(--sp-2) var(--sp-8)', borderRadius: 'var(--r-md)', fontSize: 'var(--fs-small)', lineHeight: 'var(--lh-body)', background: colors.bg, color: colors.fg, boxShadow: 'inset 0 0 0 var(--r-sm) var(--ov-08)' }">{{ chip.text }}</span>
      <span v-if="chip.chosen" style="flex-shrink: 0; margin-left: auto; display: inline-flex; color: var(--text-muted)" role="img" :aria-label="$t('reasoning.chosen')" :title="$t('reasoning.chosen')"><Icon name="verdict-ok" /></span>
      <span v-else-if="chip.idle" style="flex-shrink: 0; margin-left: auto; display: inline-flex; color: var(--text-muted)" role="img" :aria-label="$t('reasoning.notChosen')" :title="$t('reasoning.notChosen')"><Icon name="verdict-no" /></span>
      <span v-else style="flex-shrink: 0; margin-left: auto; font-size: var(--fs-small); color: var(--text-muted)">{{ chip.tip }}</span>
    </div>
    <div v-if="rule" style="display: flex; flex-direction: column; gap: var(--sp-2)"><span style="font-size: var(--fs-small); color: var(--text-muted)">{{ $t('reasoning.why') }}</span><span style="font-size: var(--fs-body); line-height: var(--lh-body)">{{ rule }}</span></div>
    <div v-if="terms.length" style="display: flex; flex-direction: column; gap: var(--sp-4)">
      <span style="font-size: var(--fs-small); color: var(--text-muted)">{{ $t('reasoning.contextEvaluation') }}</span>
      <div v-for="t in terms" :key="t.index" style="display: flex; align-items: flex-start; gap: var(--sp-8)">
        <span style="flex-shrink: 0; width: 14px; height: 18px; display: inline-flex; align-items: center; justify-content: center" role="img" :aria-label="verdictText(t)" :title="verdictText(t)"><Icon :name="verdictIcon(t.verdict)" /></span>
        <div style="display: flex; flex-direction: column; min-width: 0">
          <span class="mi-src" style="font-size: var(--fs-small); line-height: var(--lh-body); overflow-wrap: anywhere">{{ termText(t) }}</span>
          <span v-if="noteOf(t)" style="font-size: var(--fs-small); line-height: var(--lh-snug); color: var(--text-muted); overflow-wrap: anywhere">{{ noteOf(t) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
