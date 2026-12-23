<script setup lang="ts">
import AgentFilter from '@/shared/components/AgentFilter.vue'
import { IconButton, TextField } from '@/shared/ui'
import { usePanelFiltersStore } from '@/stores/panel-filters.store'

/** Busca e filtro de agentes do cabeçalho do Console. */
const filters = usePanelFiltersStore()
</script>

<template>
  <TextField v-if="filters.console.searchOpen" v-model="filters.console.q" type="text" style="width: 160px" :placeholder="$t('messages.search')" :aria-label="$t('console.search')" />
  <IconButton icon="search" :label="$t('console.search')" :selected="filters.console.searchOpen" @click="filters.console.searchOpen = !filters.console.searchOpen" />
  <AgentFilter :label="$t('messages.filterAgents')" :selected="filters.console.agents" :open="filters.console.filterOpen" @toggle="filters.console.filterOpen = !filters.console.filterOpen" @close="filters.console.filterOpen = false" @pick="filters.toggleIn(filters.console.agents, $event)" />
</template>
