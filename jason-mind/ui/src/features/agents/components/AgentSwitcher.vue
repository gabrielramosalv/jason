<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Icon } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { useSessionStore } from '@/stores/session.store'
import { agentDot } from '../domain/agent-status'

/** Nome do agente na barra de cima; com mais de um agente vira um botão que abre a lista. */
const session = useSessionStore()
const layout = useLayoutStore()
const { agents, selected, selectedAgent } = storeToRefs(session)
const open = ref(false)

const everyone = computed(() => session.allAgents && !session.focused)
const current = computed(() => (session.allAgents && session.focused ? agents.value.find((a) => a.name === session.focused) : null) ?? selected.value)
function pickAll() {
  session.focused = null
  open.value = false
}

function pick(name: string) {
  if (session.allAgents) session.focused = name
  else session.openAgent(name)
  open.value = false
}
</script>

<template>
  <div v-if="selected" style="display: flex; align-items: center; gap: var(--sp-4)">
    <h2 v-if="agents.length < 2 || layout.agentsOpen" class="mi-agtitle"><span v-if="!everyone" class="mi-dot" :style="{ background: agentDot(current!) }" />{{ everyone ? 'All agents' : current!.name }}</h2>
    <h2 v-else style="margin: 0; font-size: calc(12.8px * var(--font-scale, 1)); font-weight: 500">
      <button type="button" class="mi-btn" title="Switch agent" aria-label="Switch agent" aria-haspopup="listbox" :aria-expanded="open" style="height: 28px; padding: 0 var(--sp-8) 0 var(--sp-12); gap: var(--sp-8); border-color: transparent; font: inherit; color: var(--c-1f2329)" @click="open = !open">
        <span v-if="!everyone" class="mi-dot" :style="{ background: agentDot(current!) }" />{{ everyone ? 'All agents' : current!.name }}<Icon name="chevron-down" />
      </button>
    </h2>
    <template v-if="open">
      <div class="mi-scrim" @click="open = false" />
      <div role="listbox" aria-label="Agents" class="mi-pop" style="left: 4px; top: 34px; min-width: 190px">
        <button v-if="session.allAgents" type="button" class="mi-row" :style="{ ...(everyone ? { background: 'var(--sel-bg)' } : {}), height: '28px', padding: '0 var(--sp-12)', gap: 'var(--sp-8)' }" @click="pickAll">
          <strong style="font-weight: 500">All agents</strong>
        </button>
        <button v-for="a in agents" :key="a.name" type="button" class="mi-row" :style="{ ...(a.name === current?.name && !everyone ? { background: 'var(--sel-bg)' } : {}), height: '28px', padding: '0 var(--sp-12)', gap: 'var(--sp-8)' }" @click="pick(a.name)">
          <span class="mi-dot" :style="{ background: agentDot(a) }" />
          <strong style="font-weight: 500">{{ a.name }}</strong>
          <span style="margin-left: auto; padding-left: var(--sp-16); color: var(--c-8a8f99); font-size: calc(11.5px * var(--font-scale, 1)); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: var(--sp-4)" title="cycles"><Icon name="cycle" :size="11" />{{ a.newestCycle ?? 0 }}</span>
        </button>
      </div>
    </template>
  </div>
</template>
