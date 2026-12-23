<script setup lang="ts">
import { reactive } from 'vue'
import DockHost from '@/features/layout/components/DockHost.vue'
import { useLayoutStore } from '@/stores/layout.store'
import ChatActions from './ChatActions.vue'
import ChatPanel from './ChatPanel.vue'

/**
 * Coluna do chat de altura total, encostada na barra lateral direita, para as visões que não têm uma árvore de painéis
 * na área toda (Timeline e Agents view). Na visão do agente o chat é uma folha na borda direita da própria árvore.
 */
const layout = useLayoutStore()
const noop = () => {}
const model = reactive({
  tree: { k: 'chat' as const },
  hide: () => (layout.chatSide = false),
  activate: noop,
  move: noop,
  moveBetweenPanels: noop,
  resize: noop,
})

function startResize(e: PointerEvent) {
  const start = { x: e.clientX, width: layout.chatColumnWidth }
  const move = (ev: PointerEvent) => (layout.chatWidth = Math.min(Math.max(260, start.width + start.x - ev.clientX), Math.max(260, window.innerWidth * 0.6)))
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <div class="mi-chatcol" :style="{ width: `${layout.chatColumnWidth}px` }" data-tour="chat">
    <div class="mi-chatcol-grip" role="separator" aria-orientation="vertical" :aria-label="$t('chat.resize')" @pointerdown.prevent="startResize" />
    <DockHost :model="model as never">
      <template #actions-chat><ChatActions /></template>
      <template #body-chat><ChatPanel /></template>
    </DockHost>
  </div>
</template>

<style scoped>
.mi-chatcol { position: relative; margin-left: calc(var(--sp-4) * -1); flex: 0 0 auto; min-height: 0; align-self: stretch; display: flex; flex-direction: column; }
.mi-chatcol :deep(.mi-grid) { flex: 1 1 0; min-height: 0; }
.mi-chatcol-grip { position: absolute; left: -2px; top: 0; bottom: 0; width: 8px; cursor: col-resize; z-index: var(--z-sticky); }
</style>
