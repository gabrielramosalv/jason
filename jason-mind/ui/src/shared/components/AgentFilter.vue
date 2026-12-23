<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { Icon, IconButton } from '@/shared/ui'
import { useSessionStore } from '@/stores/session.store'

/** Botão de filtro de agentes com a lista de marcas (usado no Console e em Messages). */
defineProps<{ selected: string[]; open: boolean; label: string }>()
const emit = defineEmits<{ toggle: []; close: []; pick: [name: string] }>()
const { agents } = storeToRefs(useSessionStore())
</script>

<template>
  <div style="position: relative; display: inline-flex">
    <IconButton icon="filter" :label="label" :pressed="open" :selected="!!(open || selected.length)" @click="emit('toggle')" />
    <template v-if="open">
      <div aria-hidden="true" style="position: fixed; inset: 0; z-index: var(--z-raised)" @click="emit('close')" />
      <div role="group" :aria-label="$t('agents.title')" class="mi-menu2">
        <button v-for="a in agents" :key="a.name" type="button" class="mi-btn ghost" :aria-pressed="selected.includes(a.name)" :style="{ justifyContent: 'space-between', gap: 'var(--sp-12)', ...(selected.includes(a.name) ? { background: 'var(--sel-bg)' } : {}) }" @click="emit('pick', a.name)">
          <span>{{ a.name }}</span><Icon v-if="selected.includes(a.name)" name="check" />
        </button>
      </div>
    </template>
  </div>
</template>
