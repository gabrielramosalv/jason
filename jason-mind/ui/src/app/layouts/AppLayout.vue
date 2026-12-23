<script setup lang="ts">
import { t } from '@/shared/i18n'
import ChatFloatingWindow from '@/features/chat/components/ChatFloatingWindow.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import AgentSidebar from '@/features/agents/components/AgentSidebar.vue'
import AgentSwitcher from '@/features/agents/components/AgentSwitcher.vue'
import CycleControls from '@/features/cycles/components/CycleControls.vue'
import FeedbackDialog from '@/features/feedback/components/FeedbackDialog.vue'
import LegendModal from '@/features/help/components/LegendModal.vue'
import PanelRail from '@/features/layout/components/PanelRail.vue'
import LifecycleWindows from '@/features/lifecycle/components/LifecycleWindows.vue'
import MetricsPopover from '@/features/settings/components/MetricsPopover.vue'
import SettingsPopover from '@/features/settings/components/SettingsPopover.vue'
import WatchNotices from '@/features/inspector/components/WatchNotices.vue'
import { useWatchpointsStore } from '@/stores/watchpoints.store'
import GuidedTour from '@/features/help/components/GuidedTour.vue'
import WelcomeScreen from '@/features/help/components/WelcomeScreen.vue'
import TourMenu from '@/features/help/components/TourMenu.vue'
import AppHeader from '@/shared/components/AppHeader.vue'
import ConnectionBanner from '@/shared/components/ConnectionBanner.vue'
import { usePolling } from '@/shared/composables/usePolling'
import { IconButton } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useLayoutStore } from '@/stores/layout.store'
import { useNoveltyStore } from '@/stores/novelty.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'

const session = useSessionStore()
const layout = useLayoutStore()
const ui = useUiStore()

/** Ao trocar o tema as cores passam por uma transição curta, só durante a troca. */
const theming = ref(false)
let themingTimer = 0
watch(() => layout.theme, () => {
  theming.value = true
  window.clearTimeout(themingTimer)
  themingTimer = window.setTimeout(() => (theming.value = false), 250)
})
onBeforeUnmount(() => window.clearTimeout(themingTimer))
const novelty = useNoveltyStore()
// os pontos de observação consultam o Mind API enquanto a UI está aberta, também com o painel Source fechado
useWatchpointsStore()
const { isLive } = storeToRefs(session)

type View = 'agents' | 'cycle' | 'timeline'
const VIEWS: { key: View; icon: IconName; readonly label: string }[] = [
  { key: 'agents', icon: 'all-agents', get label() { return t('nav.agentsView') } },
  { key: 'cycle', icon: 'agents', get label() { return t('nav.agentView') } },
  { key: 'timeline', icon: 'timeline-off', get label() { return t('nav.timelineView') } },
]
const view = computed<View | null>(() => (session.allAgents ? 'agents' : layout.view))
/** Sob o ponteiro, o botão da visão aberta mostra o ícone da barra, que o clique esconde ou mostra. */
const hovered = ref<View | null>(null)
/** Troca de visão, com a barra de agentes como a pessoa a deixou; clicar na visão já aberta a esconde ou mostra. */
function openView(next: View) {
  if (view.value === next) {
    layout.agentsOpen = !layout.agentsOpen
    return
  }
  if (next === 'agents') {
    session.openAllAgents()
    return
  }
  if (next === 'timeline') novelty.markSeen('timeline')
  if (session.selectedAgent) session.openAgent(session.selectedAgent)
  layout.view = next
}

// um único polling da lista leve de agentes, com ETag, pausado com a aba oculta (REQ-012)
usePolling(() => session.refreshMas(), 1000)
</script>

<template>
  <div class="mi-root" :data-theme="layout.theme" :class="{ 'mi-touring': ui.tour !== null, 'mi-reduce': layout.reduceMotion, 'mi-theming': theming }">
    <AppHeader />
    <ConnectionBanner />
    <div class="mi-body" style="flex: 1; min-height: 0; display: flex; gap: 0; position: relative">
      <aside class="mi-rail mi-rail-l" :aria-label="$t('nav.navigation')">
        <IconButton
          v-for="v in VIEWS"
          :key="v.key"
          :icon="view === v.key && hovered === v.key ? 'sidebar' : v.icon"
          :label="view !== v.key ? v.label : layout.agentsOpen ? $t('nav.hideAgentsBar') : $t('nav.showAgentsBar')"
          :dot="v.key === 'timeline' && novelty.isNew('timeline')"
          :selected="view === v.key"
          :pressed="view === v.key"
          :data-tour="v.key === 'timeline' ? 'view-toggle' : undefined"
          @pointerenter="hovered = v.key"
          @pointerleave="hovered = null"
          @click="openView(v.key)"
        />
        <IconButton icon="feedback" :label="$t('nav.feedback')" :pressed="ui.popover === 'feedback'" style="margin-top: auto" @click="ui.popover = ui.popover === 'feedback' ? null : 'feedback'" />
      </aside>
      <AgentSidebar v-if="layout.agentsOpen" />
      <main class="mi-agent" style="flex: 1; min-width: 0; display: flex; flex-direction: column; min-height: 0; overflow: hidden; background: var(--bg-main)">
        <div v-if="!session.allAgents" class="mi-bar">
          <AgentSwitcher />
          <CycleControls />
        </div>
        <div class="mi-below" style="flex: 1 1 0; min-height: 0; min-width: 0; display: flex">
          <RouterView />
          <PanelRail v-if="!session.allAgents" />
        </div>
      </main>
      <SettingsPopover v-if="ui.popover === 'settings'" />
      <FeedbackDialog v-if="ui.popover === 'feedback'" />
      <MetricsPopover v-if="ui.popover === 'metrics'" />
    </div>
    <LegendModal v-if="ui.legend" />
    <LifecycleWindows />
    <WatchNotices />
    <ChatFloatingWindow />
    <GuidedTour v-if="ui.tour !== null" />
    <TourMenu v-if="ui.tourMenu" />
    <WelcomeScreen v-if="ui.welcome && ui.tour === null" />
  </div>
</template>
