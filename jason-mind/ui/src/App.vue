<script setup lang="ts">
import { nextTick, onMounted } from 'vue'
import { useAiStore } from '@/stores/ai.store'
import { useUiStore } from '@/stores/ui.store'
import { useLayoutStore } from '@/stores/layout.store'

const ai = useAiStore()
const ui = useUiStore()
const layout = useLayoutStore()

/** Ao voltar do login no ChatGPT (`?chatgpt=...`): reabre as configurações na aba ChatGPT se o login saiu de lá, ou o chat se saiu do chat. */
onMounted(async () => {
  const result = ai.consumeSignInResult()
  if (!result) return
  await nextTick()
  if (result.origin === 'settings') ui.openSettings('chatgpt')
  else if (result.connected) layout.show('chat')
})
</script>

<template>
  <RouterView />
</template>
