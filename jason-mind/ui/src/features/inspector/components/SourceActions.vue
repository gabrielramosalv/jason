<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'

/** O modo do painel Source code: a barra lista os intended means (padrão) ou as intenções. Um botão só, que mostra o modo para onde troca, como no Messages. */
const inspector = useInspectorStore()
</script>

<template>
  <IconButton v-if="inspector.sourceMode === 'intendedMeans'" icon="chip-intention" :label="$t('inspector.byIntention')" @click="inspector.sourceMode = 'intention'" />
  <IconButton v-else icon="chip-intended-means" :label="$t('inspector.byMeans')" @click="inspector.sourceMode = 'intendedMeans'" />
</template>
