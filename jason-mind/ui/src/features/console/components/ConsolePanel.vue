<script setup lang="ts">
import Notice from '@/shared/components/Notice.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { formatTime } from '@/shared/domain/entities'
import { useStickyScroll } from '@/shared/composables/useStickyScroll'
import { Icon, Button } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { usePanelFiltersStore } from '@/stores/panel-filters.store'
import { useAllAgentsDockStore } from '@/stores/all-agents-dock.store'
import { useSessionStore } from '@/stores/session.store'
import { useConsole } from '../composables/useConsole'

const props = defineProps<{ everyone?: boolean }>()

/** Corpo do painel Console: hora, ciclo (que leva ao Reasoning), agente (se vários) e o texto de cada .print. */
const session = useSessionStore()
const dock = useAllAgentsDockStore()
const layout = useLayoutStore()
const filters = usePanelFiltersStore()
const { selectedAgent, isLive, shown } = storeToRefs(session)

const scroller = ref<HTMLElement | null>(null)
const agents = computed(() => (filters.console.agents.length ? filters.console.agents : props.everyone ? session.agents.map((a) => a.name) : selectedAgent.value ? [selectedAgent.value] : []))
const showAgent = computed(() => agents.value.length > 1)
const until = computed(() => (props.everyone ? null : (shown.value?.sequenceEnd ?? null)))
const live = computed(() => props.everyone || isLive.value)
const enabled = computed(() => (props.everyone ? true : session.allAgents ? !!session.sidePanels.console || dock.shown.has('console') : layout.visible.console))

const { lines, error, loading, behind, hasOlder, gaps, fillGap, loadOlder } = useConsole({ agents, until, live, enabled })

const visible = computed(() => {
  const q = filters.console.q.trim().toLowerCase()
  return q ? lines.value.filter((l) => l.text.toLowerCase().includes(q)) : lines.value
})

const { atBottom, pending, onScroll, toBottom } = useStickyScroll(scroller, computed(() => visible.value.map((l) => l.sequence)), live)

/** O chip de ciclo leva ao ciclo da linha no agente dela, com o Reasoning à vista. */
function goTo(agent: string, cycle: number) {
  if (agent !== session.selectedAgent) session.openAgent(agent)
  session.goToCycle(cycle)
  layout.show('reason')
  layout.activate('reason')
}
</script>

<template>
  <div style="position: relative; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column">
  <div ref="scroller" class="mi-code" style="flex: 1 1 0; min-height: 0; overflow-y: auto; padding: var(--sp-4); font-size: var(--fs-body); background: var(--bg-main); border-radius: var(--r-lg); margin: 0 var(--sp-4) var(--sp-4)" @scroll.passive="onScroll">
    <Notice v-if="error">{{ error }}</Notice>
    <Notice v-if="behind">{{ $t('console.behind') }}</Notice>
    <div v-if="lines.length && hasOlder" style="text-align: center; padding: var(--sp-4)"><Button @click="loadOlder">{{ $t('console.earlier') }}</Button></div>
    <EmptyState v-if="!lines.length && !loading" icon="console" :text="$t('console.none')" />
    <template v-for="line in visible" :key="line.sequence">
      <div v-for="g in gaps.filter((x) => x.sequence === line.sequence)" :key="`gap-${g.sequence}`" class="mi-gap">
        <span>{{ $t('console.omitted') }}</span>
        <Button @click="fillGap(g)">{{ $t('messages.load') }}</Button>
      </div>
      <div class="mi-logrow">
        <span class="mi-logtime">{{ formatTime(line.timeMilliseconds) }}</span>
        <button type="button" class="mi-cyclink" :title="$t('console.goTo', { cycle: line.cycle })" style="color: var(--text-muted); white-space: nowrap; min-width: 56px; flex-shrink: 0; height: 18.5px; box-sizing: content-box" @click="goTo(line.agent, line.cycle)"><Icon name="cycle" />{{ line.cycle }}</button>
        <span v-if="showAgent" style="width: 72px; flex-shrink: 0; color: var(--text-muted)">{{ line.agent }}</span>
        <span style="min-width: 0; overflow-wrap: anywhere">{{ line.text }}</span>
      </div>
    </template>
  </div>
  <button v-if="!atBottom && pending > 0" type="button" class="mi-tobottom" :title="pending ? $t('console.newLatest', { count: pending }) : $t('messages.latest')" :aria-label="$t('messages.latest')" @click="toBottom()"><span>{{ $t('messages.newCount', { count: pending }) }}</span><Icon name="chevron-down" /></button>
  </div>
</template>

<style scoped>
.mi-logrow :deep(svg) {
  flex-shrink: 0;
}
</style>
