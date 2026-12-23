<script setup lang="ts">
import DialogHeader from '@/shared/components/DialogHeader.vue'
import { onBeforeUnmount, onMounted } from 'vue'
import { Icon } from '@/shared/ui'
import { useUiStore } from '@/stores/ui.store'
import { ESSENTIAL_KEY, TOUR_CHAPTERS, essentialSteps } from '../domain/tour-steps'

/** Menu inicial do tutorial: o tour curto e, abaixo, os capítulos opcionais. */
const ui = useUiStore()

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  ui.tourMenu = false
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="mi-legscrim" @click="ui.tourMenu = false">
    <div role="dialog" :aria-label="$t('header.tutorial')" class="mi-legend mi-tourmenu" @click.stop>
      <DialogHeader :title="$t('header.tutorial')" @close="ui.tourMenu = false" />
      <div class="mi-tourmenu-body">
        <button type="button" class="mi-tourmenu-item mi-tourmenu-main" @click="ui.startTour(ESSENTIAL_KEY)">
          <strong>{{ $t('tour.essential') }}</strong>
          <span>{{ $t('tour.essentialLine', { count: essentialSteps().length }) }}</span>
        </button>
        <strong class="mi-tourmenu-label">{{ $t('tourUi.chapters') }}</strong>
        <button v-for="c in TOUR_CHAPTERS" :key="c.key" type="button" class="mi-tourmenu-item" @click="ui.startTour(c.key)">
          <strong>{{ c.title }}</strong>
          <span>{{ c.blurb }}</span>
          <em>{{ $t('tour.stepsCount', { count: c.steps.length }) }}</em>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mi-tourmenu { width: 460px; }
.mi-tourmenu-body { display: flex; flex-direction: column; gap: var(--sp-8); padding: 0 var(--sp-12) var(--sp-12); overflow: auto; }
.mi-tourmenu-label { margin-top: var(--sp-8); font-size: var(--fs-body); font-weight: var(--fw-strong); }
.mi-tourmenu-item { display: grid; grid-template-columns: 1fr auto; gap: var(--sp-2) var(--sp-12); text-align: left; padding: var(--sp-8) var(--sp-12); border: 1px solid var(--bd); border-radius: var(--r-lg); background: transparent; color: inherit; font: inherit; cursor: pointer; }
.mi-tourmenu-item:hover, .mi-tourmenu-item:focus-visible { background: var(--ov-05); }
.mi-tourmenu-item strong { font-size: var(--fs-body); font-weight: var(--fw-strong); }
.mi-tourmenu-item span { grid-column: 1; font-size: var(--fs-small); color: var(--text-muted); }
.mi-tourmenu-item em { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-style: normal; font-size: var(--fs-small); color: var(--text-muted); font-variant-numeric: tabular-nums; }
.mi-tourmenu-main { border-color: var(--fill-on); }
</style>
