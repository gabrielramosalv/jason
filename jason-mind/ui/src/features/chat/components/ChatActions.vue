<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useAiStore } from '@/stores/ai.store'
import { useUiStore } from '@/stores/ui.store'
import { useLayoutStore } from '@/stores/layout.store'

/** Ações do cabeçalho do chat: configurações do ChatGPT (nas settings gerais) e flutuar/encaixar o chat. */
const ai = useAiStore()
const ui = useUiStore()
const layout = useLayoutStore()
</script>

<template>
  <template v-if="ai.chatgpt?.connected">
  <IconButton icon="settings" :label="$t('chat.settings')" @click="ui.openSettings('chatgpt')" />
  </template>
  <IconButton :icon="layout.chatFloating ? 'dock-right' : 'float-window'" :label="layout.chatFloating ? $t('chat.dock') : $t('chat.float')" @click="layout.setChatFloating(!layout.chatFloating)" />
</template>
