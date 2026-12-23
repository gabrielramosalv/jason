<script setup lang="ts">
import { t } from '@/shared/i18n'
import LoadingState from '@/shared/components/LoadingState.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { computed, ref } from 'vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import MoreDialog from '@/shared/components/MoreDialog.vue'
import type { MoreItem } from '@/shared/components/MoreDialog.vue'
import PanelSection from '@/shared/components/PanelSection.vue'
import { numericId } from '@/shared/domain/ids'
import { CONCEPT_COLORS } from '@/shared/domain/entities'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'
import { intentionCategory } from '../domain/intention-category'
import type { IntentionCategory } from '../domain/intention-category'
import type { Intention } from '../types/state.types'

/** Painel Intentions: as intenções do ciclo agrupadas por categoria, cada uma com todos os intended means da sua pilha. */
const inspector = useInspectorStore()

const SECTIONS: { key: IntentionCategory; label: string; icon: IconName }[] = [
  { key: 'executing', get label() { return t('inspector.int.executing') }, icon: 'int-executing' },
  { key: 'environment', get label() { return t('inspector.int.environment') }, icon: 'int-environment' },
  { key: 'waiting', get label() { return t('inspector.int.waiting') }, icon: 'int-waiting' },
  { key: 'queue', get label() { return t('inspector.int.queue') }, icon: 'int-queue' },
  { key: 'suspended', get label() { return t('inspector.int.suspended') }, icon: 'int-suspended' },
]

const intentions = computed(() => inspector.state?.intentions ?? [])
const groups = computed(() =>
  SECTIONS.map((s) => ({ ...s, items: intentions.value.filter((i) => intentionCategory(i) === s.key) })).filter((s) => s.items.length),
)

/** O goal que abriu a intenção (a base da pilha) leva a bandeira; os demais intended means, a pilha. */
const iconOf = (i: Intention, level: Intention['levels'][number]): IconName =>
  level === i.levels[0] && level.trigger.startsWith('+!') ? 'chip-goal' : 'chip-intended-means'

const GOAL_LIMIT = 3
const more = ref<{ intention: Intention; anchor: { left: number; bottom: number; maxHeight: number } } | null>(null)
/** A pilha, do topo (o que roda) para a base: o intended means que abriu a intenção é o último. */
const goalsOf = (i: Intention) => i.levels.map((level) => ({ level })).reverse()
/** Até {@link GOAL_LIMIT} intended means: os mais novos e o original; os do meio ficam atrás do "Show more". */
const shownGoals = (i: Intention) => {
  const all = goalsOf(i)
  return all.length <= GOAL_LIMIT ? all : [...all.slice(0, GOAL_LIMIT - 1), all[all.length - 1]!]
}
const hiddenGoals = (i: Intention) => {
  const all = goalsOf(i)
  return all.length <= GOAL_LIMIT ? [] : all.slice(GOAL_LIMIT - 1, -1)
}
const moreItems = computed<MoreItem[]>(() => (more.value ? hiddenGoals(more.value.intention) : []).map(({ level }) => ({ key: level.intendedMeansId, text: level.trigger, bg: CONCEPT_COLORS.intendedMeans.bg, color: CONCEPT_COLORS.intendedMeans.fg, badge: numericId(level.intendedMeansId) })))

function openMore(it: Intention, ev: MouseEvent) {
  const r = (ev.currentTarget as HTMLElement).getBoundingClientRect()
  more.value = { intention: it, anchor: { left: Math.max(8, r.left), bottom: Math.max(8, window.innerHeight - r.top + 6), maxHeight: Math.max(180, r.top - 16) } }
}
</script>

<template>
  <div class="mi-body-scroll">
    <LoadingState v-if="!inspector.state" skeleton :label="$t('inspector.loadingCycle')" />
    <EmptyState v-if="inspector.state && !intentions.length" icon="panel-intentions" :text="$t('inspector.noIntentions')" relevant />
    <template v-for="(g, n) in groups" :key="g.key">
      <PanelSection :label="g.label" :icon="g.icon" :count="g.items.length" :open="inspector.isOpen(`int-${g.key}`)" :divider="n > 0" @toggle="inspector.toggleSection(`int-${g.key}`)">
        <div class="mi-chips">
          <template v-for="it in g.items" :key="it.id">
            <div class="mi-intgrp">
              <div style="display: flex; align-items: center; gap: var(--sp-2)">
                <EntityChip type="intention" :id="it.id" :label="it.id" :id-badge="numericId(it.id)" icon :change="it.change" />
              </div>
              <template v-for="(gl, n) in shownGoals(it)" :key="gl.level.intendedMeansId">
                <div v-if="hiddenGoals(it).length && n === shownGoals(it).length - 1" class="mi-goalrow">
                  <span class="mi-golink" aria-hidden="true"><Icon name="goal-link" /></span>
                  <button type="button" class="mi-bchip" :title="$t('inspector.showMoreMeans', { count: hiddenGoals(it).length })" style="background: transparent; color: var(--text-muted); cursor: pointer" @click="openMore(it, $event)">{{ $t('inspector.showMore', { count: hiddenGoals(it).length }) }}</button>
                </div>
                <div class="mi-goalrow">
                  <span class="mi-golink" aria-hidden="true"><Icon name="goal-link" /></span>
                  <EntityChip type="intendedMeans" :id="gl.level.intendedMeansId" :label="gl.level.trigger" :id-badge="numericId(gl.level.intendedMeansId)" :icon-name="iconOf(it, gl.level)" icon />
                </div>
              </template>
            </div>
          </template>
        </div>
      </PanelSection>
    </template>
    <MoreDialog v-if="more" :title="$t('inspector.moreMeans', { id: numericId(more.intention.id) })" :items="moreItems" :anchor="more.anchor" @close="more = null" @pick="more = null" />
  </div>
</template>
