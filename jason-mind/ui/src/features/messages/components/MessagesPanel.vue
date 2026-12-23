<script setup lang="ts">
import Notice from '@/shared/components/Notice.vue'
import Count from '@/shared/components/Count.vue'
import { computed, ref } from 'vue'
import { t } from '@/shared/i18n'
import { storeToRefs } from 'pinia'
import { formatTime } from '@/shared/domain/entities'
import { performativeColors } from '../domain/performative'
import { useStickyScroll } from '@/shared/composables/useStickyScroll'
import CycleLink from '@/shared/components/CycleLink.vue'
import EmptyState from '@/shared/components/EmptyState.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import PanelSection from '@/shared/components/PanelSection.vue'
import { Icon, Button } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'
import { useLayoutStore } from '@/stores/layout.store'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import { usePanelFiltersStore } from '@/stores/panel-filters.store'
import { useAllAgentsDockStore } from '@/stores/all-agents-dock.store'
import { useSessionStore } from '@/stores/session.store'
import { useMessages } from '../composables/useMessages'
import type { MasMessage } from '../types/message.types'

/** Com `mas`, o painel mostra as mensagens do MAS inteiro, sem a lista de contatos. */
const props = defineProps<{ mas?: boolean }>()

/** Corpo do painel Messages: contatos à esquerda e a conversa (chat) ou as listas Received e Sent à direita. */
const session = useSessionStore()
const dock = useAllAgentsDockStore()
const layout = useLayoutStore()
const inspector = useInspectorStore()
const lifecycle = useLifecycleStore()
const filters = usePanelFiltersStore()
const { selectedAgent, isLive, shown } = storeToRefs(session)
/** O chat geral do MAS (D-178): o painel da prop `mas`, ou a escolha "System chat" no cabeçalho. */
const isMas = computed(() => !!props.mas || filters.messages.system)

const me = computed(() => (isMas.value ? null : selectedAgent.value))
const until = computed(() => (isMas.value ? null : (shown.value?.sequenceEnd ?? null)))
const live = computed(() => isMas.value || isLive.value)
const enabled = computed(() => isMas.value || (session.allAgents ? !!session.sidePanels.msgs || dock.shown.has('msgs') : layout.visible.msgs))
const fetchAgents = computed(() => (me.value ? [me.value] : []))

const { rows, counts, error, loading, hasOlder, fillGap, loadOlder } = useMessages({ agents: fetchAgents, until, live, enabled })

const all = computed<MasMessage[]>(() => rows.value.flatMap((r) => (r.kind === 'message' ? [r.message] : [])))
const peers = computed(() => [...new Set(all.value.flatMap((m) => [m.sender, m.receiver]).filter((n) => n !== me.value))])
/** Os totais de "All": tudo o que o agente enviou e tudo o que recebeu, de qualquer contato. */
const totalSent = computed(() => all.value.filter((m) => m.sender === me.value).length)
const totalReceived = computed(() => all.value.filter((m) => m.receiver === me.value).length)
const sentTo = (peer: string) => all.value.filter((m) => m.sender === me.value && m.receiver === peer).length
const recvFrom = (peer: string) => all.value.filter((m) => m.receiver === me.value && m.sender === peer).length

const conversation = computed(() => {
  const q = filters.messages.q.trim().toLowerCase()
  const peer = isMas.value ? null : filters.messages.contact
  return all.value.filter((m) => {
    if (peer && peer !== '*' && m.sender !== peer && m.receiver !== peer) return false
    if (filters.messages.agents.length && !filters.messages.agents.some((a) => a === m.sender || a === m.receiver)) return false
    return !q || `${m.performative} ${m.content} ${m.sender} ${m.receiver}`.toLowerCase().includes(q)
  })
})
const scroller = ref<HTMLElement | null>(null)
const { atBottom, pending, onScroll, toBottom } = useStickyScroll(scroller, computed(() => conversation.value.map((m) => m.id)), live)
const received = computed(() => conversation.value.filter((m) => isMas.value || m.receiver === me.value))
const sent = computed(() => conversation.value.filter((m) => isMas.value || m.sender === me.value))
const isAll = computed(() => isMas.value || filters.messages.contact === '*' || !filters.messages.contact)
const title = computed(() => (isAll.value ? t('messages.all') : filters.messages.contact))

/** Dentro de Received e de Sent, as mensagens agrupam por agente (quem mandou, quem recebeu), como as crenças por remetente. */
function byPeer(list: MasMessage[], key: 'sender' | 'receiver'): [string, MasMessage[]][] {
  const map = new Map<string, MasMessage[]>()
  for (const m of list) map.set(m[key], [...(map.get(m[key]) ?? []), m])
  return [...map.entries()]
}
const groupKey = (section: string, peer: string) => `msg-${section}:${peer}`
const isOut = (m: MasMessage) => m.sender === me.value
const mode = computed(() => (isMas.value ? 'time' : filters.messages.mode))
/** No MAS não há um agente de referência: a bolha é a clara, ocupa a largura toda e é arredondada dos quatro lados. */
const bubble = (m: MasMessage) => (isMas.value ? { alignSelf: 'stretch', maxWidth: '100%', background: 'var(--msg-out-bg)', borderColor: 'var(--msg-out-bd)', borderRadius: 'var(--r-lg)' } : { alignSelf: isOut(m) ? 'flex-end' : 'flex-start', background: isOut(m) ? 'var(--msg-out-bg)' : 'var(--msg-in-bg)', borderColor: isOut(m) ? 'var(--msg-out-bd)' : 'var(--msg-in-bd)', borderRadius: isOut(m) ? 'var(--r-lg) var(--r-lg) 3px var(--r-lg)' : 'var(--r-lg) var(--r-lg) var(--r-lg) 3px' })

const chipColors = (m: MasMessage) => performativeColors(m.performative)

/** Clicar na mensagem abre o Life cycle dela, perto de onde o clique caiu. */
function openLife(m: MasMessage, ev: MouseEvent | KeyboardEvent) {
  const agent = isMas.value ? m.sender : session.selectedAgent
  if (!agent) return
  const at = ev instanceof MouseEvent ? { x: ev.clientX, y: ev.clientY } : undefined
  lifecycle.open({ agent, id: m.id, type: 'message', label: `${m.performative}(${m.content})` }, at)
}

/** Leva ao ciclo em que o remetente enviou (`sent`) ou em que o destinatário leu (`read`) a mensagem. */
function goTo(m: MasMessage, which: 'sent' | 'read' = 'sent') {
  const at = which === 'sent' ? m.sent : m.read
  if (!at) return
  const agent = which === 'sent' ? m.sender : m.receiver
  if (isMas.value) return session.openAgentAt(agent, at.cycle)
  if (agent !== session.selectedAgent) session.selectAgent(agent)
  session.goToCycle(at.cycle)
}
void counts
</script>

<template>
  <div style="flex: 1 1 0; min-height: 0; display: flex; gap: var(--sp-4); padding: 0 var(--sp-4) var(--sp-4)">
    <nav v-if="!isMas" :aria-label="$t('messages.contacts')" class="mi-contacts">
      <button type="button" class="mi-row mi-ct" :aria-selected="isAll" :style="{ ...(isAll ? { background: 'var(--sel-code)' } : {}), padding: 'var(--sp-8)', gap: 'var(--sp-4)' }" @click="filters.messages.contact = '*'"><strong style="font-weight: var(--fw-medium); flex: 1 1 auto">{{ $t('messages.allContacts') }}</strong>
        <span style="display: inline-flex; flex-shrink: 0; gap: var(--sp-4); color: var(--text-muted); font-size: var(--fs-small)">
          <span :title="$t('messages.sent')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="sent" />{{ totalSent }}</span>
          <span :title="$t('messages.received')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="received" />{{ totalReceived }}</span>
        </span></button>
      <button v-for="p in peers" :key="p" type="button" class="mi-row mi-ct" :aria-selected="filters.messages.contact === p" :style="{ ...(filters.messages.contact === p ? { background: 'var(--sel-code)' } : {}), padding: 'var(--sp-8)', gap: 'var(--sp-4)' }" @click="filters.messages.contact = p">
        <strong style="font-weight: var(--fw-medium); flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ p }}</strong>
        <span style="display: inline-flex; flex-shrink: 0; gap: var(--sp-4); color: var(--text-muted); font-size: var(--fs-small)">
          <span :title="$t('messages.sent')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="sent" />{{ sentTo(p) }}</span>
          <span :title="$t('messages.received')" style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="received" />{{ recvFrom(p) }}</span>
        </span>
      </button>
    </nav>
    <div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column">
      <div v-if="!isMas" style="display: flex; align-items: center; justify-content: space-between; gap: var(--sp-8); min-height: 31px; margin-top: var(--sp-4); padding: 0 var(--sp-12); flex-wrap: wrap; background: var(--bg-card)"><strong style="font-weight: var(--fw-medium); font-size: var(--fs-body)">{{ title }}</strong></div>
      <Notice v-if="error">{{ error }}</Notice>
      <div v-if="mode === 'time'" style="position: relative; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column">
      <div ref="scroller" style="flex: 1 1 0; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; background: var(--bg-card)" @scroll.passive="onScroll">
        <div style="display: flex; flex-direction: column; justify-content: flex-end; flex: 1 0 auto; gap: var(--sp-8); padding: var(--sp-12) var(--sp-12)">
          <div v-if="hasOlder" style="text-align: center"><Button @click="loadOlder">{{ $t('messages.earlier') }}</Button></div>
          <EmptyState v-if="!conversation.length && !loading" icon="panel-messages" :text="$t('messages.none')" />
          <template v-for="row in rows" :key="row.kind === 'gap' ? row.id : row.message.id">
            <div v-if="row.kind === 'gap'" class="mi-gap"><span>{{ $t('messages.omitted', { count: row.omitted }) }}</span><Button @click="fillGap(row)">{{ $t('messages.load') }}</Button></div>
            <div v-else-if="conversation.includes(row.message)" class="mi-bubble" role="button" tabindex="0" :title="$t('messages.lifeOf')" :style="bubble(row.message)" @click="openLife(row.message, $event)" @keydown.enter.prevent="openLife(row.message, $event)">
              <span style="color: var(--text-muted); font-size: var(--fs-small)">
                <template v-if="isAll"><span style="color: var(--text); font-weight: var(--fw-medium)">{{ row.message.sender }}</span> {{ row.message.performative }} <span style="color: var(--text); font-weight: var(--fw-medium)">{{ row.message.receiver }}</span></template>
                <template v-else>{{ row.message.performative }}</template>
              </span>
              <div style="display: flex; align-items: flex-end; gap: var(--sp-12)">
                <span class="mi-bchip" :style="{ background: chipColors(row.message).bg, color: chipColors(row.message).fg, border: 'none' }">{{ row.message.content }}</span>
                <span style="margin-left: auto; color: var(--text-muted); font-size: var(--fs-small); white-space: nowrap; display: inline-flex; align-items: center; gap: var(--sp-4)">
                  <span v-if="row.message.sent">{{ formatTime(row.message.sent.timeMilliseconds) }}</span>
                  <CycleLink v-if="row.message.sent" :cycle="row.message.sent.cycle" :title="$t('messages.goSent', { cycle: row.message.sent.cycle, agent: row.message.sender })" @click.stop="goTo(row.message)" />
                  <CycleLink v-if="row.message.read" icon="received" :cycle="row.message.read.cycle" :title="$t('messages.goRead', { cycle: row.message.read.cycle, agent: row.message.receiver })" @click.stop="goTo(row.message, 'read')" />
                </span>
              </div>
            </div>
          </template>
        </div>
      </div>
      <button v-if="!atBottom && pending > 0" type="button" class="mi-tobottom" :title="pending ? $t('messages.newLatest', { count: pending }) : $t('messages.latest')" :aria-label="$t('messages.latest')" @click="toBottom()"><span>{{ $t('messages.newCount', { count: pending }) }}</span><Icon name="chevron-down" /></button>
      </div>
      <div v-else style="position: relative; flex: 1 1 0; min-height: 0; overflow-y: auto">
        <div style="display: flex; flex-direction: column; padding: 0 0 var(--sp-12)">
          <EmptyState v-if="!conversation.length" icon="panel-messages" :text="$t('messages.none')" />
          <PanelSection v-for="g in [{ key: 'recvOpen', label: $t('messages.received'), list: received, icon: 'received' }, { key: 'sentOpen', label: $t('messages.sent'), list: sent, icon: 'sent' }] as const" :key="g.key" :label="g.label" :icon="g.icon" :count="g.list.length" :open="filters.messages[g.key]" @toggle="filters.messages[g.key] = !filters.messages[g.key]">
            <template v-if="isAll">
              <template v-for="[peer, items] in byPeer(g.list, (g.key === 'recvOpen') !== !!isMas ? 'sender' : 'receiver')" :key="peer">
                <button type="button" class="mi-sechead mi-sechead-sub" style="padding: var(--sp-4) 0" :aria-expanded="inspector.isOpen(groupKey(g.key, peer))" @click="inspector.toggleSection(groupKey(g.key, peer))">
                  <span :style="{ display: 'inline-grid', transform: inspector.isOpen(groupKey(g.key, peer)) ? 'none' : 'rotate(-90deg)' }"><svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M3.5 5.5L7 9l3.5-3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                  <span>{{ peer }}</span><Count>{{ items.length }}</Count>
                </button>
                <div v-if="inspector.isOpen(groupKey(g.key, peer))" class="mi-chips" style="padding-left: var(--sp-16)">
                  <EntityChip v-for="m in items" :key="m.id" type="message" :id="m.id" :label="`${m.performative}(${m.content})`" icon />
                </div>
              </template>
            </template>
            <div v-else class="mi-chips">
              <EntityChip v-for="m in g.list" :key="m.id" type="message" :id="m.id" :label="`${m.performative}(${m.content})`" icon />
            </div>
          </PanelSection>
        </div>
      </div>
    </div>
  </div>
</template>
