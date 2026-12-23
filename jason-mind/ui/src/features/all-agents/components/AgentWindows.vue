<script setup lang="ts">
import Count from '@/shared/components/Count.vue'
import ChatPanel from '@/features/chat/components/ChatPanel.vue'
import ChatActions from '@/features/chat/components/ChatActions.vue'
import { computed, reactive } from 'vue'
import ConsoleActions from '@/features/console/components/ConsoleActions.vue'
import ConsolePanel from '@/features/console/components/ConsolePanel.vue'
import BeliefsActions from '@/features/inspector/components/BeliefsActions.vue'
import BeliefsPanel from '@/features/inspector/components/BeliefsPanel.vue'
import EventsPanel from '@/features/inspector/components/EventsPanel.vue'
import IntentionsPanel from '@/features/inspector/components/IntentionsPanel.vue'
import SourceActions from '@/features/inspector/components/SourceActions.vue'
import SourcePanel from '@/features/inspector/components/SourcePanel.vue'
import FloatingHost from '@/features/layout/components/FloatingHost.vue'
import type { Leaf, PanelKey } from '@/features/layout/domain/dock-tree'
import MessagesActions from '@/features/messages/components/MessagesActions.vue'
import MessagesPanel from '@/features/messages/components/MessagesPanel.vue'
import ReasoningPanel from '@/features/reasoning/components/ReasoningPanel.vue'
import { useInspectorStore } from '@/stores/inspector.store'
import { useSessionStore } from '@/stores/session.store'

/** As janelas do "All agents", flutuantes como as da Timeline: a atividade à esquerda e os painéis do agente à direita. */
const props = defineProps<{ agent: string | null }>()
const session = useSessionStore()
const inspector = useInspectorStore()

const source = reactive({
  leaves: computed<Leaf[]>(() => (props.agent ? session.agentWindows : [])),
  hide: (key: PanelKey) => session.hideWindow(key),
  activate: (key: PanelKey) => session.activateWindow(key),
})


const intentions = computed(() => inspector.state?.intentions?.length ?? null)
const events = computed(() => inspector.state?.events?.length ?? null)
</script>

<template>
  <FloatingHost class="mi-fl" :source="source" group="agents">
    <template #count-int><Count>{{ intentions }}</Count></template>
    <template #count-ev><Count>{{ events }}</Count></template>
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
</template>

<style scoped>
/* o mesmo respiro em todas as janelas: 12px nas laterais (alinhado ao ícone do cabeçalho), 8px embaixo e 4px entre itens */
.mi-fl :deep(.mi-body-scroll) {
  padding: var(--sp-4) 0 var(--sp-8);
}
.mi-fl :deep(.mi-sechead) {
  padding-top: var(--sp-4);
  padding-bottom: var(--sp-4);
}
.mi-fl :deep(.mi-divider) {
  margin: var(--sp-4) var(--sp-12);
}
.mi-fl :deep(.mi-chips),
.mi-fl :deep(.mi-indent > div) {
  gap: var(--sp-4) !important;
  padding-top: var(--sp-2) !important;
  padding-bottom: var(--sp-4) !important;
}
</style>
