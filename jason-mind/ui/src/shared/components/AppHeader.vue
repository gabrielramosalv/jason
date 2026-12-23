<script setup lang="ts">
import MetricsButton from '@/features/settings/components/MetricsButton.vue'
import { Icon } from '@/shared/ui'
import { useNoveltyStore } from '@/stores/novelty.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'

const session = useSessionStore()
const ui = useUiStore()
const novelty = useNoveltyStore()
</script>

<template>
  <header class="mi-header">
    <div style="display: flex; align-items: center; gap: var(--sp-12)">
      <strong style="font-size: var(--fs-body); font-weight: var(--fw-regular); color: var(--text-muted)">Mind Inspector</strong>
    </div>
    <h1 style="margin: 0; font-size: var(--fs-body); font-weight: var(--fw-medium)">{{ session.mas?.mas ?? '' }}</h1>
    <div style="margin-left: auto; display: flex; align-items: center; gap: var(--sp-8)">
      <div style="position: relative; display: flex">
        <button type="button" class="hd-btn" title="Help" aria-label="Help" aria-haspopup="menu" data-tour="help" style="position: relative" @click="novelty.markSeen('help'); ui.helpMenu = !ui.helpMenu"><Icon name="help" /><span v-if="novelty.isNew('help')" class="mi-newdot" aria-hidden="true" title="New" /></button>
        <template v-if="ui.helpMenu">
          <div style="position: fixed; inset: 0; z-index: calc(var(--z-popover) - 1)" @click="ui.helpMenu = false" />
          <div role="menu" aria-label="Help" class="mi-menu" style="top: calc(100% + 6px); right: 0">
            <button type="button" role="menuitem" class="hd-btn mi-menuitem" @click="ui.openWelcome()"><Icon name="sparkle" /> Welcome</button>
            <button type="button" role="menuitem" class="hd-btn mi-menuitem" @click="ui.openTourMenu()"><Icon name="chosen" /> Tutorial</button>
            <button type="button" role="menuitem" class="hd-btn mi-menuitem" @click="ui.legend = true; ui.helpMenu = false"><Icon name="legend-belief" /> Legend</button>
          </div>
        </template>
      </div>
      <MetricsButton />
      <button type="button" class="hd-btn" title="Settings" aria-label="Settings" data-tour="settings" style="position: relative" @click="novelty.markSeen('settings'); ui.toggle('settings')"><Icon name="settings" /><span v-if="novelty.isNew('settings')" class="mi-newdot" aria-hidden="true" title="New" /></button>
    </div>
  </header>
</template>
