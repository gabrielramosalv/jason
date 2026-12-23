<script setup lang="ts">
import StatusDot from '@/shared/components/StatusDot.vue'
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Icon, MenuItem } from '@/shared/ui'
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
    <h2 v-if="agents.length < 2 || layout.agentsOpen" class="mi-agtitle"><StatusDot v-if="!everyone" :color="agentDot(current!)" />{{ everyone ? $t('agents.all') : current!.name }}</h2>
    <h2 v-else style="margin: 0; font-size: var(--fs-body); font-weight: var(--fw-medium)">
      <button type="button" class="mi-btn ghost" :title="$t('agents.switch')" :aria-label="$t('agents.switch')" aria-haspopup="listbox" :aria-expanded="open" style="padding: 0 var(--sp-8) 0 var(--sp-12); gap: var(--sp-8); font: inherit; color: var(--text)" @click="open = !open">
        <StatusDot v-if="!everyone" :color="agentDot(current!)" />{{ everyone ? $t('agents.all') : current!.name }}<Icon name="chevron-down" />
      </button>
    </h2>
    <template v-if="open">
      <div class="mi-scrim" @click="open = false" />
      <div role="listbox" :aria-label="$t('agents.title')" class="mi-pop" style="left: 4px; top: 34px; min-width: 190px">
        <MenuItem v-if="session.allAgents" :selected="everyone" @click="pickAll">
          <strong style="font-weight: var(--fw-medium)">{{ $t('agents.all') }}</strong>
        </MenuItem>
        <MenuItem v-for="a in agents" :key="a.name" :selected="a.name === current?.name && !everyone" @click="pick(a.name)">
          <StatusDot :color="agentDot(a)" />
          
          <strong style="font-weight: var(--fw-medium)">{{ a.name }}</strong>
          <span style="margin-left: auto; padding-left: var(--sp-16); color: var(--text-muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: var(--sp-4)" :title="$t('agents.cycles')"><Icon name="cycle" :size="11" />{{ a.newestCycle ?? 0 }}</span>
        </MenuItem>
      </div>
    </template>
  </div>
</template>
