<script setup lang="ts">
import { Icon, IconButton } from '@/shared/ui'
import type { PanelKey } from '../domain/dock-tree'
import { PANEL_NOVELTY, useNoveltyStore } from '@/stores/novelty.store'
import { PANELS } from '../domain/panels'

/**
 * Cabeçalho de um painel: com um painel só, o ícone, o título e a contagem; com várias abas, as abas (cada uma
 * com o botão de esconder só ela). À direita ficam as ações do painel e o botão de esconder.
 */
defineProps<{ active: PanelKey; tabs: PanelKey[]; draggable?: boolean }>()
const emit = defineEmits<{ activate: [key: PanelKey]; hide: [key: PanelKey]; drag: [keys: PanelKey[], e: PointerEvent] }>()
const novelty = useNoveltyStore()
const isNew = (key: PanelKey) => {
  const n = PANEL_NOVELTY[key]
  return !!n && novelty.isNew(n)
}
function seen(key: PanelKey) {
  const n = PANEL_NOVELTY[key]
  if (n) novelty.markSeen(n)
}
</script>

<template>
  <div class="mi-ph" :style="draggable ? { cursor: 'grab' } : undefined">
    <div v-if="tabs.length > 1" class="mi-tabs">
      <span v-for="key in tabs" :key="key" class="mi-tabwrap" :data-tab="key">
        <button type="button" class="mi-tabbtn" :title="$t('panel.dragTab')" :aria-selected="key === active" :aria-label="PANELS[key].title" :style="{ position: 'relative', color: key === active ? 'var(--text)' : 'var(--text-muted)', background: key === active ? 'var(--sel-hover)' : 'transparent' }" @pointerdown.prevent="emit('drag', [key], $event)" @dragstart.prevent @click="seen(key); emit('activate', key)">
          <span style="display: inline-grid" :style="{ color: key === active ? 'var(--text)' : 'var(--text-muted)' }"><Icon :name="PANELS[key].icon" /></span>
          <span class="mi-tabtitle">{{ PANELS[key].title }}</span>
          <slot :name="`count-${key}`" />
          <span v-if="isNew(key)" class="mi-newdot" aria-hidden="true" :title="$t('common.new')" />
        </button>
        <button type="button" class="mi-tabx" :title="$t('panel.hideNamed', { name: PANELS[key].title })" :aria-label="$t('panel.hideNamed', { name: PANELS[key].title })" @click="emit('hide', key)"><Icon name="tab-close" /></button>
      </span>
    </div>
    <template v-else>
      <span style="color: var(--text); display: inline-grid; margin-left: var(--sp-8)"><Icon :name="PANELS[active].icon" /></span>
      <h2>{{ PANELS[active].title }}</h2>
      <slot :name="`count-${active}`" />
      <button v-if="!draggable" type="button" class="mi-grip" :title="$t('panel.dragContainer')" :aria-label="$t('panel.dragContainerLabel')" @pointerdown.prevent="emit('drag', [active], $event)"><Icon name="grip" /></button>
    </template>
    <span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-4)"><slot :name="`actions-${active}`" /></span>
    <IconButton icon="hide" :label="$t('panel.hide')" muted @click="emit('hide', active)" />
  </div>
</template>
