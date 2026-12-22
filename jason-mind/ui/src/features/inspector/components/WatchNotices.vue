<script setup lang="ts">
import { Button, Icon, IconButton } from '@/shared/ui'
import { useSessionStore } from '@/stores/session.store'
import { useWatchpointsStore } from '@/stores/watchpoints.store'
import type { WatchNotice } from '@/stores/watchpoints.store'

/**
 * Avisos dos pontos de observação (D-174): uma deed da linha marcada virou a corrente. A pessoa decide se vai ao ciclo;
 * nada salta sozinho e o agente não para.
 */
const watchpoints = useWatchpointsStore()
const session = useSessionStore()

/** O ciclo avisado pode ter sido podado antes de a pessoa olhar. */
const kept = (n: WatchNotice) => {
  const oldest = session.agents.find((a) => a.name === n.agent)?.oldestCycle
  return oldest == null || n.cycle >= oldest
}
</script>

<template>
  <div v-if="watchpoints.notices.length" class="mi-watch-notices" role="status" aria-live="polite">
    <section v-for="n in watchpoints.notices" :key="n.key" class="mi-watch-notice">
      <Icon name="eye" :size="14" class="mi-watch-icon" />
      <div class="mi-watch-text">
        <span><strong>{{ n.agent }}</strong>, line {{ n.line }}, reached at cycle {{ n.cycle }}</span>
        <code :title="n.content">{{ n.content }}</code>
        <span v-if="!kept(n)" class="mi-watch-gone">This cycle is no longer kept.</span>
      </div>
      <Button v-if="kept(n)" variant="primary" @click="watchpoints.goTo(n)">Go to cycle {{ n.cycle }}</Button>
      <IconButton icon="close" label="Dismiss" muted @click="watchpoints.dismiss(n.key)" />
    </section>
  </div>
</template>

<style scoped>
.mi-watch-notices { position: fixed; left: var(--sp-12); bottom: var(--sp-12); z-index: 50; display: flex; flex-direction: column; gap: var(--sp-8); max-width: min(420px, calc(100vw - 24px)); }
.mi-watch-notice { display: flex; align-items: center; gap: var(--sp-8); padding: var(--sp-8); background: var(--bg-card, #fff); border: 1px solid var(--bd-card); border-radius: 10px; box-shadow: var(--shadow-lg); font-size: calc(12px * var(--font-scale, 1)); color: var(--c-1f2329); }
.mi-watch-icon { flex: none; color: var(--c-8a8f99); }
.mi-watch-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.mi-watch-text code { font-family: var(--font-mono, ui-monospace, monospace); font-size: calc(11px * var(--font-scale, 1)); color: var(--c-8a8f99); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-watch-gone { color: var(--c-8a5a00); font-size: calc(11px * var(--font-scale, 1)); }
</style>
