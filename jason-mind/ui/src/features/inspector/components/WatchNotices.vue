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
        <span>{{ $t('inspector.watchReached', { agent: n.agent, line: n.line, cycle: n.cycle }) }}</span>
        <code :title="n.content">{{ n.content }}</code>
        <span v-if="!kept(n)" class="mi-watch-gone">{{ $t('inspector.cycleGone') }}</span>
      </div>
      <Button v-if="kept(n)" variant="primary" @click="watchpoints.goTo(n)">{{ $t('inspector.goToCycle', { cycle: n.cycle }) }}</Button>
      <IconButton icon="close" :label="$t('inspector.dismiss')" muted @click="watchpoints.dismiss(n.key)" />
    </section>
  </div>
</template>

<style scoped>
.mi-watch-notices { position: fixed; left: var(--sp-12); bottom: var(--sp-12); z-index: var(--z-toast); display: flex; flex-direction: column; gap: var(--sp-8); max-width: min(420px, calc(100vw - 24px)); }
.mi-watch-notice { display: flex; align-items: center; gap: var(--sp-8); padding: var(--sp-8); background: var(--bg-card); border: 1px solid var(--bd); border-radius: var(--r-lg); box-shadow: var(--shadow-dialog); font-size: var(--fs-small); color: var(--text); }
.mi-watch-icon { flex: none; color: var(--text-muted); }
.mi-watch-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-2); }
.mi-watch-text code { font-family: var(--font-mono, ui-monospace, monospace); font-size: var(--fs-small); color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-watch-gone { color: var(--warn); font-size: var(--fs-small); }
</style>
