<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { PANEL_NOVELTY, useNoveltyStore } from '@/stores/novelty.store'
import { PANELS, RAIL_ORDER } from '../domain/panels'

/** Barra lateral direita: um botão por painel para mostrar ou esconder, e o reset do layout. */
const layout = useLayoutStore()
const novelty = useNoveltyStore()
</script>

<template>
  <aside class="mi-rail mi-rail-r" :aria-label="$t('panel.sidebar')" data-tour="rail">
    <IconButton
      v-for="key in RAIL_ORDER"
      :key="key"
      :icon="key === 'code' ? 'rail-code' : key === 'reason' ? 'rail-reasoning' : PANELS[key].icon"
      :label="PANELS[key].rail"
      :selected="layout.visible[key]"
      :pressed="layout.visible[key]"
      :dot="!!PANEL_NOVELTY[key] && novelty.isNew(PANEL_NOVELTY[key]!)"
      @click="PANEL_NOVELTY[key] && novelty.markSeen(PANEL_NOVELTY[key]!); layout.toggle(key)"
    />
    <IconButton icon="reset-layout" :label="$t('panel.resetLayout')" style="margin-top: auto" @click="layout.reset()" />
  </aside>
</template>
