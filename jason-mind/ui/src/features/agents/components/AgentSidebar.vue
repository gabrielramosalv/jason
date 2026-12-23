<script setup lang="ts">
import StatusDot from '@/shared/components/StatusDot.vue'
import { storeToRefs } from 'pinia'
import { Icon } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { useSessionStore } from '@/stores/session.store'
import { agentDot } from '../domain/agent-status'

/** Barra lateral de agentes: um botão de 28 px por agente, com o estado e o ciclo atual. */
const session = useSessionStore()
const layout = useLayoutStore()
const { agents, selectedAgent } = storeToRefs(session)

function startResize(e: PointerEvent) {
  let last = e.clientX
  const move = (ev: PointerEvent) => {
    layout.agentsWidth = Math.min(420, Math.max(140, layout.agentsWidth + ev.clientX - last))
    last = ev.clientX
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <aside class="mi-panel mi-flat mi-agside" data-tour="agents" :aria-label="$t('agents.title')" :style="{ width: `${layout.agentsWidth + 1}px` }">
    <div class="mi-agres" role="separator" aria-orientation="vertical" :aria-label="$t('agents.resize')" @pointerdown.prevent="startResize" />
    <div class="mi-aglist" style="flex: 1 1 0; min-height: 0; overflow-y: auto; padding: var(--sp-4); display: flex; flex-direction: column; gap: var(--sp-4)">
      <button
        v-for="a in agents"
        :key="a.name"
        type="button"
        class="mi-row"
        :style="{ ...((session.allAgents ? a.name === session.focused : a.name === selectedAgent) ? { background: 'var(--sel-bg)' } : {}), flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center', height: 'var(--ctl-h)', flex: '0 0 auto', gap: 'var(--sp-4)', padding: '0 var(--sp-12)' }"
        @click="session.allAgents ? session.toggleFocus(a.name) : session.openAgent(a.name)"
      >
        <span style="display: flex; align-items: center; gap: var(--sp-8)">
          <StatusDot style="flex-shrink: 0" :title="$t('agents.state')" :color="agentDot(a)" />
          
          <strong style="font-weight: var(--fw-medium); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ a.name }}</strong>
          <span style="flex-shrink: 0; margin-left: auto; color: var(--text-muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: var(--sp-4)" :title="$t('agents.cycles')"><Icon name="cycle" :size="11" />{{ a.newestCycle ?? 0 }}</span>
        </span>
      </button>
      <p v-if="!agents.length" class="mi-empty">{{ $t('agents.none') }}</p>
    </div>
  </aside>
</template>
