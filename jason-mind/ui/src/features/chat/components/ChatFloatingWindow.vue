<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Icon, IconButton } from '@/shared/ui'
import { CHAT_WIDTH_SHARE, useLayoutStore } from '@/stores/layout.store'
import ChatActions from './ChatActions.vue'
import ChatPanel from './ChatPanel.vue'

/**
 * Chat como janela flutuante, disponível em qualquer visão: arrasta-se pelo cabeçalho, redimensiona-se pelo canto e
 * volta ao lugar ancorado pelo botão do cabeçalho. A posição e o tamanho ficam guardados até redefinir o layout.
 */
const layout = useLayoutStore()
const EDGE = 8
const box = ref({ x: 0, y: 0, w: 420, h: 520 })
function place() {
  const w = Math.min(Math.max(300, Math.round(window.innerWidth * CHAT_WIDTH_SHARE)), window.innerWidth - 2 * EDGE)
  const h = Math.min(520, window.innerHeight - 2 * EDGE)
  box.value = { x: Math.max(EDGE, window.innerWidth - w - 56), y: Math.max(EDGE, 56), w, h }
}
/** Volta ao lugar em que a pessoa deixou, sem sair da janela do navegador. */
function restore() {
  const saved = layout.chatBox
  if (!saved) return place()
  const w = Math.min(saved.w, window.innerWidth - 2 * EDGE)
  const h = Math.min(saved.h, window.innerHeight - 2 * EDGE)
  box.value = { x: Math.max(EDGE, Math.min(saved.x, window.innerWidth - EDGE - w)), y: Math.max(EDGE, Math.min(saved.y, window.innerHeight - EDGE - 40)), w, h }
}
onMounted(restore)
watch(() => layout.resetCount, place)

function drag(e: PointerEvent, mode: 'move' | 'size') {
  if ((e.target as HTMLElement).closest('button')) return
  const origin = { px: e.clientX, py: e.clientY, ...box.value }
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - origin.px
    const dy = ev.clientY - origin.py
    if (mode === 'move') {
      box.value.x = Math.max(EDGE, Math.min(origin.x + dx, window.innerWidth - EDGE - box.value.w))
      box.value.y = Math.max(EDGE, Math.min(origin.y + dy, window.innerHeight - EDGE - 40))
    } else {
      box.value.w = Math.max(300, Math.min(origin.w + dx, window.innerWidth - EDGE - box.value.x))
      box.value.h = Math.max(240, Math.min(origin.h + dy, window.innerHeight - EDGE - box.value.y))
    }
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    layout.chatBox = { ...box.value }
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <section v-if="layout.chatFloating && layout.chatFloatOpen" class="mi-chatfloat" :aria-label="$t('chat.title')" data-tour="chat" :style="{ left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` }">
    <div class="mi-ph" style="cursor: grab" @pointerdown.prevent="drag($event, 'move')">
      <span style="color: var(--text); display: inline-grid; margin-left: var(--sp-8)"><Icon name="sparkle" /></span>
      <h2>{{ $t('chat.title') }}</h2>
      <span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-4)"><ChatActions /></span>
      <IconButton icon="hide" :label="$t('panel.hide')" muted @click="layout.chatFloatOpen = false" />
    </div>
    <ChatPanel />
    <span class="mi-chatfloat-rz" aria-hidden="true" @pointerdown.prevent="drag($event, 'size')" />
  </section>
</template>

<style scoped>
.mi-chatfloat { position: fixed; z-index: var(--z-panel); display: flex; flex-direction: column; min-height: 0; overflow: hidden; background: var(--bg-card); border: 1px solid var(--bd); border-radius: var(--r-lg); box-shadow: var(--shadow-dialog); }
.mi-chatfloat-rz { position: absolute; right: 0; bottom: 0; width: 16px; height: 16px; cursor: nwse-resize; z-index: var(--z-sticky); }
</style>
