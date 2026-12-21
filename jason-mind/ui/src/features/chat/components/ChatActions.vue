<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useChatStore } from '@/stores/chat.store'
import { useLayoutStore } from '@/stores/layout.store'

/** Ações do cabeçalho do chat: configurações e limpar a conversa. */
const chat = useChatStore()
const layout = useLayoutStore()
</script>

<template>
  <template v-if="chat.chatgpt?.connected">
  <IconButton icon="settings" label="Chat settings" :pressed="chat.showSettings" :selected="chat.showSettings" @click="chat.showSettings = !chat.showSettings" />
  <IconButton icon="trash-simple" label="Clear the conversation" :muted="!chat.turns.length" @click="chat.clear()" />
  </template>
  <IconButton :icon="layout.chatFloating ? 'dock-right' : 'float-window'" :label="layout.chatFloating ? 'Dock the chat' : 'Float the chat'" @click="layout.setChatFloating(!layout.chatFloating)" />
</template>
