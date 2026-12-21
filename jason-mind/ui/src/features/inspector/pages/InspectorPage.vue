<script setup lang="ts">
import ChatPanel from '@/features/chat/components/ChatPanel.vue'
import ChatActions from '@/features/chat/components/ChatActions.vue'
import ChatSideColumn from '@/features/chat/components/ChatSideColumn.vue'
import { computed, reactive, ref } from 'vue'
import AllAgentsView from '@/features/all-agents/components/AllAgentsView.vue'
import ConsoleActions from'@/features/console/components/ConsoleActions.vue'
import ConsolePanel from '@/features/console/components/ConsolePanel.vue'
import DockHost from '@/features/layout/components/DockHost.vue'
import FloatingHost from '@/features/layout/components/FloatingHost.vue'
import MessagesActions from '@/features/messages/components/MessagesActions.vue'
import MessagesPanel from '@/features/messages/components/MessagesPanel.vue'
import ReasoningPanel from '@/features/reasoning/components/ReasoningPanel.vue'
import SearchBox from '@/features/search/components/SearchBox.vue'
import TimelineView from '@/features/timeline/components/TimelineView.vue'
import { Icon, IconButton } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'
import { useLayoutStore } from '@/stores/layout.store'
import { useNoveltyStore } from '@/stores/novelty.store'
import { useSearchStore } from '@/stores/search.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import BeliefsActions from '../components/BeliefsActions.vue'
import SourceActions from '../components/SourceActions.vue'
import BeliefsPanel from '../components/BeliefsPanel.vue'
import EventsPanel from '../components/EventsPanel.vue'
import IntentionsPanel from '../components/IntentionsPanel.vue'
import SourcePanel from '../components/SourcePanel.vue'
import { useAgentState } from '../composables/useAgentState'
import { useArrowKeys } from '../composables/useArrowKeys'

/** A tela do agente: ferramentas de busca à esquerda, a visão de ciclo (painéis ancorados) ou a Timeline (janelas). */
useAgentState()
useArrowKeys()
const layout = useLayoutStore()
const session = useSessionStore()
const inspector = useInspectorStore()
const search = useSearchStore()
const ui = useUiStore()
const novelty = useNoveltyStore()

const intCount = computed(() => inspector.state?.intentions?.length ?? null)
const evCount = computed(() => inspector.state?.events?.length ?? null)
const timeline = computed(() => layout.view === 'timeline')

/** O dock de baixo da Timeline, sob as janelas flutuantes. */
const timelineDock = reactive({
  tree: computed(() => layout.timelineTree),
  hide: layout.hide,
  activate: layout.activate,
  move: layout.move,
  moveBetweenPanels: layout.moveBetweenPanels,
  resize: layout.resize,
})

function resizeDock(e: PointerEvent) {
  const start = { y: e.clientY, height: layout.timelineHeight }
  const move = (ev: PointerEvent) => (layout.timelineHeight = Math.min(Math.max(120, start.height + start.y - ev.clientY), Math.max(120, window.innerHeight * 0.7)))
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <aside v-if="!session.overview && !session.allAgents" class="mi-rail mi-rail-l" aria-label="Timeline tools" data-tour="tools">
    <IconButton icon="search-cycles" strong label="Search cycles" :dot="novelty.isNew('search')" :pressed="ui.searchOpen" :selected="ui.searchOpen" @click="novelty.markSeen('search'); ui.searchOpen = !ui.searchOpen" />
    <IconButton icon="relevant-cycles" strong :label="ui.relevantOnly ? 'Show all cycles' : 'Show only relevant cycles'" :dot="novelty.isNew('relevant')" :pressed="ui.relevantOnly" :selected="ui.relevantOnly" @click="novelty.markSeen('relevant'); ui.relevantOnly = !ui.relevantOnly" />
  </aside>
  <div class="mi-stage" style="position: relative; flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column">
    <SearchBox v-if="ui.searchOpen && !session.allAgents" @close="ui.searchOpen = false" />
    <p v-if="!session.selectedAgent" class="mi-emptybig" style="margin: auto">Waiting for the first agent of the MAS…</p>
    <AllAgentsView v-else-if="session.allAgents" />
    <div v-else-if="session.overview" class="mi-grid">
      <div class="mi-dockin">
      <section class="mi-panel mi-card mi-dock" data-k="console" aria-label="Console" style="position: absolute; left: 2px; top: 2px; width: calc(100% - 4px); height: calc(100% - 4px)">
        <div class="mi-ph">
          <span style="color: var(--c-1f2329, #1c2024); display: inline-grid; margin-left: var(--sp-8)"><Icon name="console" /></span>
          <h2>Console</h2>
          <span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-4)"><ConsoleActions /></span>
        </div>
        <ConsolePanel />
      </section>
      </div>
    </div>
    <template v-else>
      <template v-if="timeline">
        <div style="position: relative; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column">
          <TimelineView :relevant-only="ui.relevantOnly" />
          <FloatingHost class="mi-fl">
            <template #count-int><span class="mi-count">{{ intCount }}</span></template>
            <template #count-ev><span class="mi-count">{{ evCount }}</span></template>
            <template #actions-bel><BeliefsActions /></template>
            <template #actions-code><SourceActions /></template>
            <template #actions-console><ConsoleActions /></template>
            <template #actions-msgs><MessagesActions /></template>
            <template #actions-chat><ChatActions /></template>
            <template #body-code><SourcePanel /></template>
            <template #body-int><IntentionsPanel /></template>
            <template #body-ev><EventsPanel /></template>
            <template #body-bel><BeliefsPanel /></template>
            <template #body-console><ConsolePanel /></template>
            <template #body-msgs><MessagesPanel /></template>
            <template #body-reason><ReasoningPanel /></template>
            <template #body-chat><ChatPanel /></template>
          </FloatingHost>
        </div>
        <template v-if="layout.timelineTree">
          <div class="mi-tldockgrip" role="separator" aria-orientation="horizontal" aria-label="Resize height" @pointerdown.prevent="resizeDock" />
          <div class="mi-tldockbox" :style="{ height: `${layout.timelineHeight}px` }">
            <DockHost :model="timelineDock">
              <template #count-int><span class="mi-count">{{ intCount }}</span></template>
              <template #count-ev><span class="mi-count">{{ evCount }}</span></template>
              <template #actions-bel><BeliefsActions /></template>
              <template #actions-code><SourceActions /></template>
              <template #actions-console><ConsoleActions /></template>
              <template #actions-msgs><MessagesActions /></template>
              <template #actions-chat><ChatActions /></template>
              <template #body-code><SourcePanel /></template>
              <template #body-int><IntentionsPanel /></template>
              <template #body-ev><EventsPanel /></template>
              <template #body-bel><BeliefsPanel /></template>
              <template #body-console><ConsolePanel /></template>
              <template #body-msgs><MessagesPanel /></template>
              <template #body-reason><ReasoningPanel /></template>
              <template #body-chat><ChatPanel /></template>
            </DockHost>
          </div>
        </template>
      </template>
      <DockHost v-else>
        <template #count-int><span class="mi-count">{{ intCount }}</span></template>
        <template #count-ev><span class="mi-count">{{ evCount }}</span></template>
        <template #actions-bel><BeliefsActions /></template>
        <template #actions-code><SourceActions /></template>
        <template #actions-console><ConsoleActions /></template>
        <template #actions-msgs><MessagesActions /></template>
        <template #actions-chat><ChatActions /></template>
        <template #body-code><SourcePanel /></template>
        <template #body-int><IntentionsPanel /></template>
        <template #body-ev><EventsPanel /></template>
        <template #body-bel><BeliefsPanel /></template>
        <template #body-console><ConsolePanel /></template>
        <template #body-msgs><MessagesPanel /></template>
        <template #body-reason><ReasoningPanel /></template>
        <template #body-chat><ChatPanel /></template>
      </DockHost>
    </template>
  </div>
  <ChatSideColumn v-if="timeline && layout.chatSide && !session.overview && !session.allAgents" />
</template>

<style scoped>
.mi-tldockgrip {
  flex: 0 0 8px;
  cursor: row-resize;
  position: relative;
  z-index: 6;
}
.mi-tldockbox {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  margin-top: -4px;
}
.mi-tldockbox > .mi-grid {
  flex: 1 1 0;
}
</style>
