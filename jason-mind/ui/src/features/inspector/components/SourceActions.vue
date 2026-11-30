<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'

/** O modo do painel Source code: a barra lista os objetivos (padrão) ou as intenções. Um botão só, que mostra o modo para onde troca, como no Messages. */
const inspector = useInspectorStore()
</script>

<template>
  <IconButton v-if="inspector.sourceMode === 'goal'" icon="chip-intention" label="By intention" @click="inspector.sourceMode = 'intention'" />
  <IconButton v-else icon="chip-goal" label="By goal" @click="inspector.sourceMode = 'goal'" />
</template>
