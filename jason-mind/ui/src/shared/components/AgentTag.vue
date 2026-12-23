<script setup lang="ts">
import StatusDot from './StatusDot.vue'
import { computed } from 'vue'
import { agentDot } from '@/features/agents/domain/agent-status'
import { useSessionStore } from '@/stores/session.store'

/** Nome de um agente com o ponto de estado da barra de agentes (ativo, ocioso ou terminado); o clique faz o mesmo que lá. */
const props = defineProps<{ name: string }>()
const session = useSessionStore()
const agent = computed(() => session.agents.find((a) => a.name === props.name))

function open() {
  if (session.allAgents) session.toggleFocus(props.name)
  else session.openAgent(props.name)
}
</script>

<template>
  <button v-if="agent" type="button" class="mi-cyclink" :title="session.allAgents ? $t('agents.focus') : $t('agents.open')" @click.stop="open">
    <StatusDot :color="agentDot(agent)" />{{ name }}
  </button>
  <span v-else>{{ name }}</span>
</template>
