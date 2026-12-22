<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { Icon } from '@/shared/ui'
import { useUiStore } from '@/stores/ui.store'
import { ESSENTIAL_KEY, ESSENTIAL_STEPS, TOUR_CHAPTERS } from '../domain/tour-steps'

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
    <div role="dialog" aria-label="Tutorial" class="mi-legend mi-tourmenu" @click.stop>
      <div class="mi-ph"><h2>Tutorial</h2><button type="button" class="mi-btn mi-icon" title="Close" aria-label="Close" style="margin-left: auto; border-color: transparent; color: var(--c-8a8f99)" @click="ui.tourMenu = false"><Icon name="close" /></button></div>
      <div class="mi-tourmenu-body">
        <button type="button" class="mi-tourmenu-item mi-tourmenu-main" @click="ui.startTour(ESSENTIAL_KEY)">
          <strong>Essential tour</strong>
          <span>{{ ESSENTIAL_STEPS.length }} steps: the parts you use most. Start here.</span>
        </button>
        <strong class="mi-tourmenu-label">Chapters</strong>
        <button v-for="c in TOUR_CHAPTERS" :key="c.key" type="button" class="mi-tourmenu-item" @click="ui.startTour(c.key)">
          <strong>{{ c.title }}</strong>
          <span>{{ c.blurb }}</span>
          <em>{{ c.steps.length }} steps</em>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mi-tourmenu { width: 460px; }
.mi-tourmenu-body { display: flex; flex-direction: column; gap: var(--sp-8); padding: 0 var(--sp-12) var(--sp-12); overflow: auto; }
.mi-tourmenu-label { margin-top: var(--sp-8); font-size: calc(12.8px * var(--font-scale, 1)); font-weight: 600; }
.mi-tourmenu-item { display: grid; grid-template-columns: 1fr auto; gap: var(--sp-2, 2px) var(--sp-12); text-align: left; padding: var(--sp-8) var(--sp-12); border: 1px solid var(--bd-ctl); border-radius: 8px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
.mi-tourmenu-item:hover, .mi-tourmenu-item:focus-visible { background: var(--ov-05); }
.mi-tourmenu-item strong { font-size: calc(12.8px * var(--font-scale, 1)); font-weight: 600; }
.mi-tourmenu-item span { grid-column: 1; font-size: calc(12px * var(--font-scale, 1)); color: var(--c-5b5f6b); }
.mi-tourmenu-item em { grid-column: 2; grid-row: 1 / span 2; align-self: center; font-style: normal; font-size: calc(11.5px * var(--font-scale, 1)); color: var(--c-8a8f99); font-variant-numeric: tabular-nums; }
.mi-tourmenu-main { border-color: var(--btn-primary-bg); }
</style>
