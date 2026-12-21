<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useChatStore } from '@/stores/chat.store'

/** Ações do cabeçalho do chat: configurações e limpar a conversa. */
const chat = useChatStore()
</script>

<template>
  <IconButton icon="settings" label="Chat settings" :pressed="chat.showSettings" :selected="chat.showSettings" @click="chat.showSettings = !chat.showSettings" />
  <IconButton icon="trash-simple" label="Clear the conversation" :muted="!chat.turns.length" @click="chat.clear()" />
</template>
