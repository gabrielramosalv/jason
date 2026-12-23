<script setup lang="ts">
import StatusDot from '@/shared/components/StatusDot.vue'
import AiSparkles from '@/shared/ui/AiSparkles.vue'
import { CHATGPT_USAGE_URL } from '../services/chatgpt.service'
import JsonCode from './JsonCode.vue'
import { computed, getCurrentInstance, h, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, render, watch } from 'vue'
import AgentTag from '@/shared/components/AgentTag.vue'
import CycleLink from '@/shared/components/CycleLink.vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import SourceChip from '@/shared/components/SourceChip.vue'
import { planText } from '@/features/reasoning/domain/plan-text'
import { lifecycleService } from '@/features/lifecycle/services/lifecycle.service'
import { formatNumber, locale, localeTag, t } from '@/shared/i18n'
import { Button, Icon, IconButton, RingButton, MenuItem } from '@/shared/ui'
import { agentDot } from '@/features/agents/domain/agent-status'
import { renderMarkdown } from '../domain/markdown'
import ThinkingIndicator from './ThinkingIndicator.vue'
import { toolSubject } from '../domain/tool-label'
import type { PanelKey } from '@/features/layout/domain/dock-tree'
import { parseMindLink } from '../domain/mind-link'
import type { MindLink } from '../domain/mind-link'
import { useUiStore } from '@/stores/ui.store'
import { useLifecycleStore } from '@/stores/lifecycle.store'
import { useAiStore } from '@/stores/ai.store'
import { useChatStore } from '@/stores/chat.store'
import type { ChatTurn } from '@/stores/chat.store'
import { useSessionStore } from '@/stores/session.store'
import { useLayoutStore } from '@/stores/layout.store'
import { useInspectorStore } from '@/stores/inspector.store'
import { useSourceIndexStore } from '@/stores/source-index.store'
import type { SourceContext } from '../domain/markdown'

/**
 * Chat com um ou mais agentes. Cada pergunta leva o estado mental de cada agente escolhido (o ciclo mostrado na UI
 * para o agente aberto e o mais novo para os demais), no formato Mind State v2, montado pelo Mind API, mais o harness. O "+" escolhe os agentes
 * e o texto discreto abaixo da caixa escolhe o modelo.
 */
const chat = useChatStore()
const ai = useAiStore()
const session = useSessionStore()
const layout = useLayoutStore()
const ui = useUiStore()
const lifecycle = useLifecycleStore()
const inspector = useInspectorStore()
const sourceIndex = useSourceIndexStore()
/** Logo oficial do ChatGPT, carregada do site da OpenAI sem alteração (branca no tema escuro, preta no claro); some se não carregar. */
const SIWC_LOGO = 'https://developers.openai.com/assets/siwc/sign-in-buttons/chatgpt-logo-'
const logoSrc = computed(() => `${SIWC_LOGO}${layout.theme === 'dark' ? 'white' : 'black'}.svg`)
const logoFailed = ref(false)

/** O mesmo limite do Mind API por pergunta. */
const MAX_AGENTS = 16

/** O agente selecionado na barra lateral (no "All agents", o em foco); nulo quando não há nenhum. */
const followed = computed(() => (session.allAgents ? session.focused : session.selectedAgent) ?? null)
/** Os agentes da pergunta: o da barra lateral; sem ele, os escolhidos no "+"; por padrão todos; sem nenhum chip, vai o resumo do SMA e o modelo consulta o Mind API. */
const targets = computed(() => {
  const names = followed.value ? [followed.value] : (chat.agents ?? session.agents.map((a) => a.name).slice(0, MAX_AGENTS))
  return names.filter((n) => session.agents.some((a) => a.name === n))
})
const chips = computed(() => targets.value.map((n) => session.agents.find((a) => a.name === n)!))

const draft = ref('')
const notice = ref<string | null>(null)
const agentMenu = ref(false)
const modelMenu = ref(false)
const meterOpen = ref(false)
/** Posição fixa do popover aberto, ancorado acima do botão, para não ser cortado pelo painel. */
const popStyle = ref<Record<string, string>>({})
function openAbove(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  popStyle.value = { position: 'fixed', right: `${Math.max(8, window.innerWidth - r.right)}px`, bottom: `${window.innerHeight - r.top + 6}px`, left: 'auto', top: 'auto' }
}
const PALETTE = ['var(--blue)', 'var(--ok)', 'var(--warn)', 'var(--violet)', 'var(--teal)', 'var(--orange)', 'var(--violet)', 'var(--blue)']
/** As medidas da última resposta, que vale para a conversa aberta (também a recarregada do Mind API). */
const lastStats = computed(() => [...chat.turns].reverse().find((t) => t.stats)?.stats ?? null)
const totalChars = computed(() => (chat.context ? chat.context.parts.reduce((n, p) => n + p.chars, 0) : 0))
/** Só depois da primeira resposta: a janela ocupada é a da última rodada (entrada + saída), não a soma das rodadas de ferramentas. */
const perChar = computed(() => (lastStats.value && totalChars.value ? lastStats.value.lastPromptCount / totalChars.value : 0))
const partTokens = computed(() => (lastStats.value ? chat.context?.parts ?? [] : []).map((p, i) => ({ ...p, tokens: Math.round(p.chars * perChar.value), color: PALETTE[i % PALETTE.length]! })))
/** O Mind API nomeia as partes do prompt em inglês ("Instructions", "alice · cycle 3"); a tela mostra no idioma escolhido. */
function partLabel(p: { label: string; kind: string }): string {
  if (p.kind === 'harness') return t('chat.part.instructions')
  if (p.kind === 'question') return t('chat.part.question')
  if (p.kind === 'history') return t('chat.part.history', { count: /\((\d+)\)/.exec(p.label)?.[1] ?? 0 })
  if (p.label === 'System summary') return t('chat.part.summary')
  const state = /^(.*) · cycle (\d+)$/.exec(p.label)
  return state ? t('chat.part.state', { agent: state[1]!, cycle: state[2]! }) : p.label
}
const promptTokens = computed(() => lastStats.value?.lastPromptCount ?? 0)
const answerTokens = computed(() => lastStats.value?.lastEvalCount ?? 0)
const usedTokens = computed(() => promptTokens.value + answerTokens.value)
const usedPct = computed(() => Math.min(100, Math.round((usedTokens.value / Math.max(1, ai.contextWindow)) * 100)))
const freeTokens = computed(() => Math.max(0, ai.contextWindow - usedTokens.value))
const nearLimit = computed(() => usedPct.value >= 80)
const scroller = ref<HTMLElement | null>(null)
const field = ref<HTMLTextAreaElement | null>(null)

const SINGLE_SUGGESTIONS = ['chat.fixed.single.1', 'chat.fixed.single.2', 'chat.fixed.single.3', 'chat.fixed.single.4', 'chat.fixed.single.5'] as const
const MULTI_SUGGESTIONS = ['chat.fixed.multi.1', 'chat.fixed.multi.2', 'chat.fixed.multi.3', 'chat.fixed.multi.4', 'chat.fixed.multi.5'] as const
const fixedSuggestions = computed(() => (targets.value.length === 1 ? SINGLE_SUGGESTIONS : MULTI_SUGGESTIONS).map((key) => t(key)))
/** As perguntas do modelo; sem elas (falha ou ainda sem resposta), as fixas. */
const shownSuggestions = computed(() => (chat.suggestions.length ? chat.suggestions : fixedSuggestions.value).slice(0, 4))
/** As perguntas sugeridas são do sistema ou do agente em foco; pedem-se só com a conta conectada e a lista à vista. */
watch(() => [ai.chatgpt?.connected, ai.model, followed.value, chat.view, locale.value] as const, ([connected, model, agent, view]) => {
  if (connected && model && view === 'list') void chat.loadSuggestions(agent)
}, { immediate: true })

function toggleAgent(name: string) {
  const on = targets.value.includes(name)
  if (!on && targets.value.length >= MAX_AGENTS) {
    notice.value = t('chat.maxAgents', { max: MAX_AGENTS })
    return
  }
  notice.value = null
  chat.agents = on ? targets.value.filter((n) => n !== name) : [...targets.value, name]
}

/** Ciclo do estado de cada agente: o mostrado na UI para o agente aberto, o mais novo para os demais. */
const cycleOf = (name: string) => (name === followed.value ? session.cycle : null)
/** Com um agente selecionado a pergunta é só sobre ele, no ciclo visto na linha do tempo; o chip mostra isso. */
const scoped = computed(() => (followed.value ? session.agents.find((a) => a.name === followed.value) ?? null : null))
const scopeLabel = computed(() => (session.cycle === null ? t('chat.scopeLatest') : t('chat.scopeCycle', { cycle: session.cycle })))

/** A consulta em andamento, para o indicador dizer o que o modelo está lendo. */
function runningSubject(t: ChatTurn): string | undefined {
  const use = [...(t.tools ?? [])].reverse().find((u) => u.status === 'running')
  return use ? toolSubject(use.name, use.arguments) : undefined
}
/** Consultas abertas na conversa, por "turno-consulta". */
const openTools = ref(new Set<string>())
function toggleTool(key: string) {
  const next = new Set(openTools.value)
  if (!next.delete(key)) next.add(key)
  openTools.value = next
}
function isJson(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}
/** JSON legível quando o texto é JSON; senão o texto como veio. */
function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}
/** Aviso curto sob o composer; some sozinho. */
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function warn(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = null), 6000)
}
onBeforeUnmount(() => clearTimeout(noticeTimer))

const agentNames = computed(() => session.agents.map((agent) => agent.name))

/** Os agentes que as respostas citam e os da pergunta atual: o fonte deles é lido para ligar as citações de arquivo, linhas e código ao Source code. */
const citedAgents = computed(() => [...new Set([...chat.turns.flatMap((t) => t.agents ?? []), ...targets.value])].filter((n) => agentNames.value.includes(n)))
watch(citedAgents, (agents) => void sourceIndex.ensure(agents), { immediate: true })
const sourceContextCache = new Map<string, SourceContext>()
/** O contexto de fonte de uma resposta: o fonte dos agentes dela (ou, sem a lista, dos da pergunta), na ordem em que aparecem. */
function sourcesOf(t: ChatTurn): SourceContext {
  const agents = t.agents?.length ? t.agents : targets.value
  const key = `${agents.join(',')}:${sourceIndex.version}`
  let ctx = sourceContextCache.get(key)
  if (!ctx) {
    ctx = { key, lookup: sourceIndex.lookup(agents), plan: sourceIndex.planOwner(agents) }
    sourceContextCache.set(key, ctx)
  }
  return ctx
}
const instance = getCurrentInstance()
const entityInfo = new Map<string, { type: string; label: string } | null>()
const mountedChips = new Set<HTMLElement>()

/** O rótulo e o tipo reais da entidade, pelo Mind API: uma entidade que não existe mais (podada) vira texto simples. */
async function loadEntity(agent: string, id: string) {
  const key = `${agent}/${id}`
  if (entityInfo.has(key)) return entityInfo.get(key)!
  const res = await lifecycleService.get(agent, id).catch(() => null)
  const info = res?.data ? { type: res.data.type, label: res.data.label } : null
  entityInfo.set(key, info)
  return info
}

function mountChip(el: HTMLElement, agent: string, id: string, info: { type: string; label: string }) {
  if (!el.isConnected) return
  const numbered = info.type === 'intention' || info.type === 'intendedMeans'
  const vnode = h(EntityChip, { type: info.type, label: info.label, id, agent, icon: true, idBadge: numbered ? id.replace(/^[a-z]+/, '') : null })
  vnode.appContext = instance?.appContext ?? null
  el.textContent = ''
  render(vnode, el)
  mountedChips.add(el)
}

/** Troca cada ponto de entidade da resposta pelo próprio EntityChip da interface, que a resposta renderizada de novo apaga. */
async function mountChips() {
  for (const el of mountedChips) {
    if (!el.isConnected) {
      render(null, el)
      mountedChips.delete(el)
    }
  }
  const root = instance?.proxy?.$el as HTMLElement | undefined
  for (const el of root?.querySelectorAll<HTMLElement>('.mi-src-slot:not([data-ready])') ?? []) {
    el.setAttribute('data-ready', '')
    const vnode = h(SourceChip, { label: el.textContent ?? '', title: el.getAttribute('data-title') ?? undefined })
    vnode.appContext = instance?.appContext ?? null
    el.textContent = ''
    render(vnode, el)
    mountedChips.add(el)
  }
  for (const el of root?.querySelectorAll<HTMLElement>('.mi-plan-slot:not([data-ready])') ?? []) {
    const agent = el.getAttribute('data-agent')!
    const plan = sourceIndex.planOf(agent, el.getAttribute('data-plan')!)
    if (!plan) continue
    el.setAttribute('data-ready', '')
    const last = plan.body.reduce((n, d) => Math.max(n, d.line), plan.source.line)
    el.setAttribute('data-source', '1')
    el.setAttribute('data-source-file', plan.source.path.split(/[\\/]/).pop()!)
    el.setAttribute('data-from', String(plan.source.line))
    el.setAttribute('data-to', String(last))
    const vnode = h(EntityChip, { type: 'plan', label: planText(plan), icon: true, static: true })
    vnode.appContext = instance?.appContext ?? null
    el.textContent = ''
    render(vnode, el)
    mountedChips.add(el)
  }
  for (const el of root?.querySelectorAll<HTMLElement>('.mi-cycle-slot:not([data-ready]), .mi-agent-slot:not([data-ready])') ?? []) {
    el.setAttribute('data-ready', '')
    const name = el.getAttribute('data-agent-name') ?? el.getAttribute('data-ent-agent')!
    const cycle = el.getAttribute('data-cycle')
    const vnode = cycle === null
      ? h(AgentTag, { name })
      : h('span', { class: 'mi-cycle-chip' }, [h(AgentTag, { name }), h(CycleLink, { cycle, title: t('chat.goToCycle', { cycle, agent: name }) })])
    vnode.appContext = instance?.appContext ?? null
    el.textContent = ''
    render(vnode, el)
    mountedChips.add(el)
  }
  const slots = root?.querySelectorAll<HTMLElement>('.mi-ent-slot:not([data-ready])') ?? []
  for (const el of slots) {
    el.setAttribute('data-ready', '')
    const agent = el.getAttribute('data-ent-agent')!
    const id = el.getAttribute('data-ent-id')!
    const known = entityInfo.get(`${agent}/${id}`)
    if (known) mountChip(el, agent, id, known)
    else if (known === undefined) void loadEntity(agent, id).then((info) => info && mountChip(el, agent, id, info))
  }
}
onMounted(mountChips)
onUpdated(mountChips)
onBeforeUnmount(() => {
  for (const el of mountedChips) render(null, el)
  mountedChips.clear()
})

const VIEW_PANELS: Record<string, PanelKey> = { source: 'code', intentions: 'int', events: 'ev', beliefs: 'bel', reasoning: 'reason', console: 'console', messages: 'msgs', 'system-chat': 'msgs' }

/** Abre uma funcionalidade da interface: o painel ou a janela na tela atual; só troca de visão quando a funcionalidade é a própria visão. */
function openView(link: Extract<MindLink, { kind: 'view' }>) {
  const named = link.agent ? session.agents.find((a) => a.name === link.agent) : null
  if (link.agent && !named) {
    warn(t('chat.noAgent', { agent: link.agent }))
    return
  }
  if (link.view === 'agents-map') {
    session.openAllAgents()
    return
  }
  if (link.view === 'legend') {
    ui.legend = true
    return
  }
  if (link.view === 'tutorial') {
    ui.openTourMenu()
    return
  }
  if (link.view === 'usage') {
    ui.popover = 'metrics'
    return
  }
  const needsAgent = session.allAgents || !session.selectedAgent
  const target = named ?? (needsAgent ? session.agents[0] : null)
  if (named && link.cycle != null) session.openAgentAt(named.name, link.cycle)
  else if (target) session.openAgent(target.name)
  if (link.view === 'timeline') {
    layout.view = 'timeline'
    return
  }
  layout.view = 'cycle'
  if (link.view === 'search') ui.searchOpen = true
  else if (link.view === 'relevant-cycles') ui.relevantOnly = true
  else {
    const panel = VIEW_PANELS[link.view]
    if (panel) {
      layout.show(panel)
      layout.activate(panel)
    }
  }
}

/** Clique numa referência `mind://` da resposta: vai ao ciclo no Reasoning, ou abre só a janela do Life cycle da entidade, sem trocar de agente, de ciclo nem de tela. */
function followLink(el: Element) {
  const link = parseMindLink(el.getAttribute('data-mind') ?? '')
  if (link?.kind === 'view') {
    openView(link)
    return
  }
  const agent = link ? session.agents.find((a) => a.name === link.agent) : null
  if (!link || !agent) {
    warn(link ? t('chat.noAgent', { agent: link.agent }) : t('chat.invalidRef'))
    return
  }
  if (link.kind === 'cycle') {
    const oldest = agent.oldestCycle
    const newest = agent.newestCycle
    if (oldest == null || newest == null || link.cycle < oldest || link.cycle > newest) {
      warn(t('chat.cycleGone', { cycle: link.cycle, agent: agent.name, oldest: oldest ?? '—', newest: newest ?? '—' }))
      return
    }
    session.openAgentAt(agent.name, link.cycle)
    layout.show('reason')
    layout.activate('reason')
    return
  }
  if (link.kind === 'entity') lifecycle.open({ agent: agent.name, id: link.id, type: link.type, label: link.id })
}
/** Clique numa citação do código-fonte: abre o Source code do agente certo, rola até a linha e destaca o trecho. */
async function openSource(el: HTMLElement) {
  const file = el.dataset.sourceFile ?? null
  const from = el.dataset.from === undefined ? null : Number(el.dataset.from)
  const to = el.dataset.to === undefined ? from : Number(el.dataset.to)
  const holder = el.closest<HTMLElement>('[data-agents]')
  const asked = el.dataset.agent ? [el.dataset.agent] : (holder?.dataset.agents?.split(',').filter(Boolean) ?? [])
  const candidates = [...asked, ...(followed.value ? [followed.value] : [])].filter((n) => session.agents.some((a) => a.name === n))
  await sourceIndex.ensure(candidates)
  const agent = candidates.find((n) => !file || sourceIndex.has(n, file))
  if (!agent) {
    warn(file ? t('chat.fileNotIn', { file, agents: candidates.join(', ') || t('chat.anyAgent') }) : t('chat.noAgentCode'))
    return
  }
  session.openAgent(agent)
  layout.view = 'cycle'
  layout.show('code')
  layout.activate('code')
  inspector.focusSource(agent, file ? sourceIndex.pathOf(agent, file) : null, from, to)
}
function onAnswerClick(e: MouseEvent | KeyboardEvent) {
  const target = e.target as HTMLElement | null
  const source = target?.closest<HTMLElement>('[data-source]')
  if (source) {
    if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    void openSource(source)
    return
  }
  const copy = target?.closest<HTMLElement>('[data-copy]')
  if (copy) {
    if (e instanceof KeyboardEvent) return
    const code = copy.closest('.mi-code-block')?.querySelector('pre')?.textContent ?? ''
    void navigator.clipboard.writeText(code).then(() => {
      copy.textContent = t('chat.copied')
      window.setTimeout(() => (copy.textContent = t('chat.copy')), 1500)
    })
    return
  }
  const el = target?.closest('[data-mind]')
  if (!el) return
  if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  followLink(el)
}
const isLast = (i: number) => i === chat.turns.length - 1

/** O nome da conversa aberta: o dado pelo modelo; até chegar (ou se falhar), a primeira pergunta encurtada. */
const heading = computed(() => {
  if (chat.title) return chat.title
  const first = chat.turns.find((t) => t.role === 'user')?.content.replace(/\s+/g, ' ').trim() ?? ''
  return first.length > 60 ? `${first.slice(0, 59).trimEnd()}…` : first || t('chat.newConversation')
})
/** "agora", "há 5 min", "há 2 h", "há 3 d": há quanto tempo foi a última atividade da conversa, no idioma da interface. */
function ago(at: number): string {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000))
  if (s < 60) return t('chat.now')
  const relative = new Intl.RelativeTimeFormat(localeTag.value, { numeric: 'always', style: 'narrow' })
  if (s < 3600) return relative.format(-Math.floor(s / 60), 'minute')
  if (s < 86400) return relative.format(-Math.floor(s / 3600), 'hour')
  return relative.format(-Math.floor(s / 86400), 'day')
}
const listError = ref<string | null>(null)
async function openConversation(id: string) {
  listError.value = null
  try {
    await chat.openConversation(id)
  } catch {
    listError.value = t('chat.convGone')
    await chat.loadConversations()
  }
}
async function removeConversation(id: string) {
  listError.value = null
  try {
    await chat.deleteConversation(id)
  } catch {
    listError.value = t('chat.deleteFailed')
    /** Se a conversa já não existe no Mind API, o destino é o mesmo: a lista. */
    if (id === chat.conversationId) chat.showList()
    else await chat.loadConversations()
  }
}

const canSend = computed(() => !!draft.value.trim() && !chat.busy)

async function submit(text = draft.value) {
  if (!text.trim() || chat.busy) return
  draft.value = ''
  await nextTick()
  grow()
  await chat.send(targets.value.map((agent) => ({ agent, cycle: cycleOf(agent) })), text)
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    void submit()
  }
}
/** A caixa cresce com o texto, até um limite. */
function grow() {
  const el = field.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 180)}px`
}

watch(() => [chat.turns.length, chat.turns[chat.turns.length - 1]?.content], async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight })
})
const manualUrl = ref<string | null>(null)
async function cancelSignIn() {
  manualUrl.value = null
  await ai.cancelChatGptSignIn()
}
async function connectChatGpt() {
  manualUrl.value = await ai.connectChatGpt()
}
/** Só depois de o Mind API informar o estado da conta: sem conta conectada o chat mostra apenas o botão de login. */
/** Há um login aberto no navegador (a consulta periódica do estado fica no ai.store). */
const waiting = computed(() => ai.waiting)
const needsSignIn = computed(() => (ai.chatgpt !== null || ai.chatgptError !== null) && !ai.chatgpt?.connected)
</script>

<template>
  <div class="mi-chat" :aria-label="$t('chat.label')" data-tour="chat">
    <header v-if="!needsSignIn && chat.view === 'conversation'" class="mi-chat-head">
      <IconButton icon="arrow-left" :label="$t('chat.back')" @click="chat.showList()" />
      <h3 class="mi-chat-title" :title="heading">{{ heading }}</h3>
      <IconButton v-if="chat.conversationId" icon="trash-simple" :label="$t('chat.delete')" @click="removeConversation(chat.conversationId)" />
    </header>
    <div ref="scroller" class="mi-chat-list">
      <div v-if="needsSignIn" class="mi-chat-empty mi-chat-choose">
        <img v-if="!logoFailed" :src="logoSrc" alt="ChatGPT" width="40" height="40" class="mi-chat-logo" referrerpolicy="no-referrer" @error="logoFailed = true" />
        <p v-if="ai.chatgpt && !ai.chatgpt.storageAvailable" class="mi-chat-error">{{ $t('chat.noStorage') }}</p>
        <Button variant="primary" class="mi-chat-signin-btn" :loading="waiting ? true : undefined" :disabled="!!ai.chatgpt && !ai.chatgpt.storageAvailable" @click="connectChatGpt()">
          {{ waiting ? $t('settings.waiting') : $t('settings.continueChatGpt') }}
        </Button>
        <div v-if="waiting" class="mi-chat-signin-row">
          <Button class="mi-chat-signin-btn" @click="connectChatGpt()">{{ $t('settings.reopenSignIn') }}</Button>
          <Button class="mi-chat-signin-btn" @click="cancelSignIn()">{{ $t('common.cancel') }}</Button>
        </div>
        <p v-if="manualUrl" class="mi-chat-account">{{ $t('settings.browserFailed') }} <a :href="manualUrl" target="_blank" rel="noopener noreferrer">{{ $t('settings.openSignIn') }}</a></p>
        <p v-if="ai.chatgptError" class="mi-chat-error">{{ ai.chatgptError }}</p>
        <p class="mi-chat-account mi-chat-plan-note">{{ $t('chat.planNote') }}</p>
      </div>
      <section v-else-if="chat.view === 'list' && chat.conversations.length" class="mi-chat-convs" :aria-label="$t('chat.conversations')">
        <p v-if="listError" class="mi-chat-error" role="alert">{{ listError }}</p>
        <ul>
          <li v-for="c in chat.conversations" :key="c.id">
            <button type="button" class="mi-chat-conv" @click="openConversation(c.id)">
              <span class="mi-chat-conv-title">{{ c.title || $t('chat.untitled') }}</span>
              <span class="mi-chat-conv-meta"><Icon name="clock" :size="11" />{{ ago(c.updatedAt) }}</span>
            </button>
          </li>
        </ul>
      </section>
      <div v-else-if="chat.view === 'list'" class="mi-chat-empty">
        <p v-if="targets.length === 1"><strong>{{ $t('chat.askOneLead', { name: targets[0]! }) }}</strong> {{ $t('chat.askOne') }}</p>
        <p v-else-if="targets.length"><strong>{{ $t('chat.askManyLead', { count: targets.length }) }}</strong> {{ $t('chat.askMany') }}</p>
        <p v-else>{{ $t('chat.askSystem') }}</p>
      </div>
      <div v-for="(t, i) in needsSignIn || chat.view === 'list' ? [] : chat.turns" :key="i" class="mi-chat-turn" :class="[`mi-chat-${t.role}`, { 'mi-chat-failed': t.error }]">
        <section v-if="t.tools?.length" class="mi-chat-tools" :aria-label="$t('chat.queries')">
          <ul>
            <li v-for="(u, k) in t.tools" :key="`tool-${k}`" :class="{ 'mi-chat-tool-failed': u.status === 'failed' }">
              <button type="button" class="mi-chat-tool-row" :aria-expanded="openTools.has(`${i}-${k}`)" @click="toggleTool(`${i}-${k}`)">
                <span class="mi-chat-tool-state">
                  <AiSparkles v-if="u.status === 'running'" :size="12" class="mi-chat-load" />
                  <Icon v-else-if="u.status === 'failed'" name="close" :size="12" />
                </span>
                <span class="mi-chat-tool-text"><code>{{ u.name }}</code> {{ toolSubject(u.name, u.arguments) }}<em v-if="u.status === 'failed'"> · {{ $t('chat.failed') }}</em></span>
                <Icon name="chevron-down" :size="12" class="mi-chat-tool-chev" :class="{ 'mi-chat-tool-open': openTools.has(`${i}-${k}`) }" />
              </button>
              <div v-if="openTools.has(`${i}-${k}`)" class="mi-chat-tool-detail">
                <p>{{ $t('chat.parameters') }}</p>
                <JsonCode :text="prettyJson(u.arguments)" />
                <p>{{ $t('chat.result') }}</p>
                <pre v-if="u.status === 'running'">{{ $t('chat.running') }}</pre>
                <div v-else-if="u.output && !isJson(u.output)" class="mi-chat-tool-md mi-md" v-html="renderMarkdown(u.output, agentNames)" />
                <JsonCode v-else-if="u.output" :text="prettyJson(u.output)" />
                <pre v-else>{{ u.error ?? $t('chat.noResult') }}</pre>
              </div>
            </li>
          </ul>
        </section>
        <div v-if="t.role === 'assistant' && !t.error && t.content" class="mi-chat-text mi-md" @click="onAnswerClick" @keydown="onAnswerClick" v-html="renderMarkdown(t.content, agentNames, sourcesOf(t))" :data-agents="(t.agents?.length ? t.agents : targets).join(',')" />
        <div v-else-if="!(t.role === 'assistant' && chat.busy && isLast(i) && t.phase !== 'writing')" class="mi-chat-text">{{ t.content }}</div>
        <ThinkingIndicator v-if="t.role === 'assistant' && chat.busy && isLast(i) && t.phase && t.phase !== 'writing'" :phase="t.phase" :subject="runningSubject(t)" />
        <a v-if="t.limit" class="mi-btn mi-chat-manage" :href="CHATGPT_USAGE_URL" target="_blank" rel="noopener noreferrer">{{ $t('chat.manageUsage') }}</a>
        <div v-if="t.stats" class="mi-chat-meta">{{ t.agents?.join(', ') }} · {{ $t('chat.seconds', { value: formatNumber(t.stats.totalMs / 1000, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) }) }} · {{ formatNumber(t.stats.promptEvalCount) }} + {{ formatNumber(t.stats.evalCount) }} tokens</div>
      </div>
    </div>

    <div v-if="ai.chatgpt?.connected" class="mi-chat-composer-wrap">
      <div v-if="chat.view === 'list' && !chat.busy" class="mi-chat-suggestions" :aria-label="$t('chat.suggested')">
        <div class="mi-chat-suggestions-head">
          <span>{{ $t('chat.suggestions') }}</span>
          <IconButton icon="reload" :label="$t('chat.suggestOther')" muted :disabled="chat.suggestionsLoading" @click="chat.loadSuggestions(followed, true)" />
        </div>
        <p v-if="chat.suggestionsLoading" class="mi-chat-suggestions-wait"><AiSparkles :size="12" class="mi-chat-load" />{{ $t('chat.suggestionsWait') }}</p>
        <template v-else><Button v-for="s in shownSuggestions" :key="s" class="mi-chat-suggest" @click="submit(s)">{{ s }}</Button></template>
      </div>
      <p v-if="notice" class="mi-chat-error">{{ notice }}</p>
      <div class="mi-chat-composer">
        <textarea ref="field" v-model="draft" rows="2" :placeholder="scoped ? $t('chat.askAboutNamed', { name: scoped.name }) : $t('chat.askAboutAgents')" @input="grow" @keydown="onKey" />
        <div class="mi-chat-actions">
          <div class="mi-chat-left">
          <div v-if="scoped" class="mi-chat-chips">
            <span class="mi-btn mi-chat-chip mi-chat-scope" :title="$t('chat.scopeTitle', { name: scoped.name, scope: scopeLabel })" style="cursor: default">
              <StatusDot :color="agentDot(scoped)" />{{ scoped.name }} · {{ scopeLabel }}
            </span>
          </div>
          <div v-else style="position: relative">
            <IconButton icon="plus-lg" :label="$t('chat.addAgents')" aria-haspopup="listbox" :aria-expanded="agentMenu" @click="agentMenu = !agentMenu; modelMenu = false" />
            <template v-if="agentMenu">
              <div class="mi-scrim" @click="agentMenu = false" />
              <div role="listbox" aria-multiselectable="true" :aria-label="$t('agents.title')" class="mi-pop mi-chat-pop" style="left: 0; bottom: 38px; min-width: 210px">
                <MenuItem v-for="a in session.agents" :key="a.name" role="option" :selected="targets.includes(a.name)" @click="toggleAgent(a.name)">
                  <StatusDot :color="agentDot(a)" />
                  <strong style="font-weight: var(--fw-medium)">{{ a.name }}</strong>
                  <span style="margin-left: auto; padding-left: var(--sp-16); color: var(--text-muted); font-size: var(--fs-small); font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: var(--sp-4)" :title="$t('agents.cycles')"><Icon name="cycle" :size="11" />{{ a.newestCycle ?? 0 }}</span>
                  <Icon v-if="targets.includes(a.name)" name="check" :size="12" />
                </MenuItem>
                <p v-if="!session.agents.length" class="mi-empty">{{ $t('agents.none') }}</p>
              </div>
            </template>
          </div>
          <div v-if="!scoped && !chips.length" class="mi-chat-chips">
            <span class="mi-btn mi-chat-chip mi-chat-scope" :title="$t('chat.summaryTitle')" style="cursor: default">{{ $t('chat.summaryChip') }}</span>
          </div>
          <div v-if="!scoped && chips.length" class="mi-chat-chips">
            <Button v-for="a in chips" :key="a.name" class="mi-chat-chip" :title="$t('chat.remove', { name: a.name })" :aria-label="$t('chat.remove', { name: a.name })" @click="toggleAgent(a.name)">
              <StatusDot :color="agentDot(a)" />{{ a.name }}
              <Icon name="close" :size="10" />
            </Button>
          </div>
          </div>
          <div class="mi-chat-right">
            <div style="position: relative">
              <RingButton :percent="usedPct" :title="$t('chat.contextPercent', { percent: usedPct })" :label="$t('chat.context')" :expanded="meterOpen" @click="openAbove($event); meterOpen = !meterOpen; modelMenu = false; agentMenu = false" />
              <Teleport to=".mi-root"><template v-if="meterOpen">
                <div class="mi-scrim" @click="meterOpen = false" />
                <div role="dialog" :aria-label="$t('chat.context')" class="mi-pop mi-chat-ctx" :style="popStyle">
                  <div class="mi-chat-ctx-head"><strong>{{ $t('chat.context') }}</strong><span>{{ $t('chat.contextHead', { model: ai.model, tokens: formatNumber(ai.contextWindow), estimated: ai.contextWindowEstimated ? $t('chat.estimated') : '' }) }}</span></div>
                  <p v-if="!lastStats" class="mi-empty">{{ $t('chat.contextEmpty') }}</p>
                  <template v-else>
                    <p class="mi-chat-ctx-total">{{ $t('chat.contextTotal', { used: formatNumber(usedTokens), window: formatNumber(ai.contextWindow), percent: usedPct }) }} <em v-if="ai.contextWindowEstimated">{{ $t('chat.estimatedShort') }}</em></p>
                    <div class="mi-chat-ctx-bar" role="img" :aria-label="$t('chat.contextUsed', { percent: usedPct })">
                      <span v-for="p in partTokens" :key="p.label" :style="{ width: `${(p.tokens / ai.contextWindow) * 100}%`, background: p.color }" :title="partLabel(p)" />
                      <span v-if="answerTokens" :style="{ width: `${(answerTokens / ai.contextWindow) * 100}%`, background: 'var(--text-subtle)' }" :title="$t('chat.currentAnswer')" />
                    </div>
                    <ul class="mi-chat-ctx-list">
                      <li v-for="p in partTokens" :key="p.label"><i :style="{ background: p.color }" /><span class="mi-chat-ctx-name">{{ partLabel(p) }}</span><span>{{ formatNumber(p.tokens) }}</span></li>
                      <li v-if="answerTokens"><i style="background: var(--text-subtle)" /><span class="mi-chat-ctx-name">{{ $t('chat.currentAnswer') }}</span><span>{{ formatNumber(answerTokens) }}</span></li>
                      <li><i class="mi-chat-ctx-free" /><span class="mi-chat-ctx-name">{{ $t('chat.free') }}</span><span>{{ formatNumber(freeTokens) }}</span></li>
                    </ul>
                    <p class="mi-chat-ctx-note">{{ $t('chat.lastRound', { prompt: formatNumber(lastStats!.lastPromptCount), answer: formatNumber(lastStats!.lastEvalCount) }) }}</p>
                    <p v-if="lastStats!.promptEvalCount + lastStats!.evalCount !== usedTokens" class="mi-chat-ctx-note">{{ $t('chat.allRounds', { total: formatNumber(lastStats!.promptEvalCount + lastStats!.evalCount), prompt: formatNumber(lastStats!.promptEvalCount), answer: formatNumber(lastStats!.evalCount) }) }}</p>
                    <p v-if="nearLimit" class="mi-chat-error">{{ $t('chat.nearLimit') }}</p>
                  </template>
                </div>
              </template></Teleport>
            </div>
            <div style="position: relative">
              <Button variant="ghost" class="mi-chat-model" :title="$t('chat.model')" :aria-label="$t('chat.model')" aria-haspopup="listbox" :aria-expanded="modelMenu" @click="openAbove($event); modelMenu = !modelMenu; agentMenu = false; meterOpen = false">{{ ai.model }}<Icon name="chevron-down" :size="10" /></Button>
              <Teleport to=".mi-root"><template v-if="modelMenu">
                <div class="mi-scrim" @click="modelMenu = false" />
                <div role="listbox" :aria-label="$t('chat.models')" class="mi-pop mi-chat-pop" :style="{ ...popStyle, width: 'max-content', minWidth: '220px', maxWidth: 'calc(100vw - 24px)' }">
                  <MenuItem v-for="m in ai.models" :key="m.name" role="option" :selected="m.name === ai.model" @click="ai.model = m.name; modelMenu = false">
                    <strong style="font-weight: var(--fw-medium); white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{ m.label ?? m.name }}</strong>
                  </MenuItem>
                  <p v-if="!ai.models.length" class="mi-empty">{{ ai.modelsError ?? $t('chat.noModels') }}</p>
                </div>
              </template></Teleport>
            </div>
          <IconButton v-if="!chat.busy" icon="arrow-up" :label="$t('chat.send')" :primary="canSend" :disabled="!canSend" @click="submit()" />
          <IconButton v-else icon="stop-square" :label="$t('chat.stop')" strong @click="chat.stop()" />
          </div>
        </div>
      </div>
      <p v-if="ai.chatgpt.planUsage" class="mi-chat-plan">{{ $t('chat.usingPlan') }} · <a :href="CHATGPT_USAGE_URL" target="_blank" rel="noopener noreferrer">{{ $t('chat.manageUsage') }}</a></p>
    </div>
  </div>
</template>

<style scoped>
.mi-chat-load { color: var(--text-muted); }
.mi-chat-head { flex: none; box-sizing: border-box; height: var(--bar-h); display: flex; align-items: center; gap: var(--sp-8); padding: var(--bar-pad); box-shadow: inset 0 -1px 0 var(--bd); }
.mi-chat-title { flex: 1; min-width: 0; margin: 0; font-size: var(--fs-body); font-weight: var(--fw-strong); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-chat-suggestions { display: flex; flex-direction: column; gap: var(--sp-4); margin-bottom: var(--sp-8); }
.mi-chat-suggestions-head { display: flex; align-items: center; justify-content: space-between; font-size: var(--fs-small); color: var(--text-muted); }
.mi-chat-suggestions-wait { display: flex; align-items: center; gap: var(--sp-8); margin: 0; padding: var(--sp-8) var(--sp-12); font-size: var(--fs-small); color: var(--text-muted); }
.mi-chat-convs { display: flex; flex-direction: column; gap: var(--sp-8); }
.mi-chat-convs ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; border: 1px solid var(--bd); border-radius: var(--r-lg); overflow: hidden; }
.mi-chat-convs li { display: flex; align-items: center; padding: 0 var(--sp-8); }
.mi-chat-convs li + li { border-top: 1px solid var(--bd); }
.mi-chat-convs li:hover { background: var(--sel-hover); }
.mi-chat-conv { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: var(--sp-8); padding: var(--sp-8) 0; border: none; background: transparent; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.mi-chat-conv-title { flex: 1; min-width: 0; font-weight: var(--fw-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-chat-conv-meta { flex: none; display: inline-flex; align-items: center; gap: var(--sp-4); white-space: nowrap; font-size: var(--fs-caption); color: var(--text-muted); }
.mi-chat { position: relative; box-sizing: border-box; flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; font-size: var(--fs-body); color: var(--text); }
.mi-chat-sub { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text-muted); font-size: var(--fs-small); }
.mi-chat-list { flex: 1 1 0; min-height: 0; overflow-y: auto; background: var(--bg-card); padding: var(--sp-12); display: flex; flex-direction: column; gap: var(--sp-12); }
.mi-chat-empty { display: flex; flex-direction: column; gap: var(--sp-8); color: var(--text-muted); }
.mi-chat-suggest { height: auto; min-height: var(--ctl-h); padding: var(--sp-8) var(--sp-12); text-align: left; white-space: normal; justify-content: flex-start; }
.mi-chat-turn { display: flex; flex-direction: column; gap: var(--sp-4); max-width: 92%; }
.mi-chat-user { align-self: flex-end; }
.mi-chat-user .mi-chat-text { background: var(--sel-bg); }
.mi-chat-assistant .mi-chat-text { background: var(--bg-card); }
.mi-chat-manage { align-self: flex-start; margin: var(--sp-8) 0 0; text-decoration: none; }
.mi-chat-plan { margin: var(--sp-8) 0 0; text-align: center; font-size: var(--fs-caption); color: var(--text-muted); }
.mi-chat-plan a { color: inherit; text-decoration: underline; }
.mi-chat-failed .mi-chat-text { border: 1px solid var(--danger); }
.mi-chat-text { white-space: pre-wrap; word-break: break-word; line-height: var(--lh-body); padding: var(--sp-8) var(--sp-12); border-radius: var(--r-lg); }
.mi-chat-meta { font-size: var(--fs-caption); color: var(--text-muted); padding: 0 var(--sp-4); }
/* Bloco das consultas ao Mind API: fica acima da resposta e permanece depois dela. */
.mi-chat-tools { border: 1px solid var(--bd); border-radius: var(--r-lg); background: transparent; display: flex; flex-direction: column; overflow: hidden; }
.mi-chat-tools ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
.mi-chat-tools li { display: flex; flex-direction: column; width: 100%; box-sizing: border-box; font-size: var(--fs-small); color: var(--text-muted); }
.mi-chat-tool-row { display: flex; align-items: flex-start; gap: var(--sp-8); width: 100%; box-sizing: border-box; padding: var(--sp-8); border: none; background: transparent; font: inherit; color: inherit; text-align: left; cursor: pointer; }
.mi-chat-tool-row:hover { background: var(--sel-hover); }
.mi-chat-tool-text { flex: 1; min-width: 0; }
.mi-chat-tool-chev { flex: none; margin-top: var(--sp-2); color: var(--text-muted); transition: transform var(--dur-fast); }
.mi-chat-tool-open { transform: rotate(180deg); }
.mi-chat-tool-detail { padding: 0 var(--sp-8) var(--sp-8); display: flex; flex-direction: column; gap: var(--sp-4); }
.mi-chat-tool-detail p { margin: 0; font-size: var(--fs-caption); color: var(--text-muted); }
.mi-chat-tool-md { max-height: 220px; overflow: auto; padding: var(--sp-8); border: 1px solid var(--bd); border-radius: var(--r-md); font-size: var(--fs-small); color: var(--text); }
.mi-chat-tool-detail pre, .mi-chat-tool-detail :deep(.mi-json) { margin: 0; max-height: 220px; overflow: auto; padding: var(--sp-8); border: 1px solid var(--bd); border-radius: var(--r-md); font-family: var(--font-mono, ui-monospace, monospace); font-size: var(--fs-caption); line-height: var(--lh-body); white-space: pre-wrap; word-break: break-word; color: var(--text); }
.mi-chat-tools li + li { border-top: 1px solid var(--bd); }
.mi-chat-tool-state { flex: none; display: inline-grid; place-items: center; width: 14px; height: 16px; }
.mi-chat-tool-state:empty { display: none; }
.mi-chat-tool-text code { font-family: var(--font-mono, ui-monospace, monospace); font-size: var(--fs-caption); background: var(--bg-float); border-radius: var(--r-sm); padding: 0 var(--sp-4); color: var(--text); }
.mi-chat-tool-text em { font-style: normal; }
.mi-chat-tool-failed .mi-chat-tool-state, .mi-chat-tool-failed .mi-chat-tool-text em { color: var(--danger); }
.mi-chat-caret { opacity: var(--op-dim); }
.mi-chat-error { color: var(--danger); font-size: var(--fs-small); margin: 0 0 var(--sp-4); }
.mi-chat-composer-wrap { padding: 0 var(--sp-12) var(--sp-12); }
/* Caixa no estilo do Claude: cantos bem arredondados, respiro grande, texto em cima e ações embaixo. */
.mi-chat-composer { display: flex; flex-direction: column; gap: var(--sp-8); padding: var(--sp-8); border: 1px solid var(--bd); border-radius: var(--r-lg); background: var(--bg-card); }
.mi-chat-composer textarea:hover, .mi-chat-composer textarea:focus { background: transparent; box-shadow: none; outline: none; }
.mi-chat-composer textarea { width: 100%; box-sizing: border-box; min-height: 44px; max-height: 180px; resize: none; border: none; outline: none; background: transparent; font: inherit; font-size: var(--fs-body); line-height: var(--lh-body); color: inherit; padding: var(--sp-4); }
.mi-chat-chips { display: flex; flex-wrap: wrap; gap: var(--sp-4); }
.mi-chat-chip { padding: 0 var(--sp-8); background: var(--sel-hover); }
.mi-chat-chip:hover { background: var(--sel-bg); }
/* A linha de ações quebra: o grupo da direita desce quando o painel é estreito, em vez de passar por cima dos chips. */
/* A borda visível de cada botão (+, chips, anel, modelo, enviar) fica a --sp-8 das bordas do campo: o padding do composer é o único espaço, e a linha de ações alinha tudo pela base. */
.mi-chat-actions { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: var(--sp-8); }
.mi-chat-left { display: flex; align-items: flex-end; gap: var(--sp-4); flex: 1 1 120px; min-width: 0; }
.mi-chat-left .mi-chat-chips { flex: 1 1 0; min-width: 0; }
.mi-chat-right { display: flex; align-items: flex-end; gap: var(--sp-4); flex-shrink: 0; margin-left: auto; }
.mi-chat-model { border-color: transparent; color: var(--text-muted); padding-right: var(--sp-8); }
.mi-chat-logo { width: 40px; height: 40px; margin-bottom: var(--sp-4); }
.mi-chat-signin-row { display: flex; align-items: center; gap: var(--sp-8); }
.mi-chat-plan-note { max-width: 280px; font-size: var(--fs-small); line-height: var(--lh-body); text-align: center; }
.mi-chat-signin-btn { width: fit-content; align-self: flex-start; }
.mi-chat-choose { flex: 1; align-items: center; justify-content: center; text-align: center; }
.mi-chat-choose .mi-chat-signin-btn { align-self: center; }
.mi-chat-waiting { display: flex; flex-direction: column; align-items: flex-start; gap: var(--sp-8); }
.mi-chat-account { margin: 0; color: var(--text-muted); font-size: var(--fs-small); }
.mi-md :deep(p) { margin: 0 0 var(--sp-8); }
.mi-md :deep(p:last-child), .mi-md :deep(ul:last-child), .mi-md :deep(ol:last-child) { margin-bottom: 0; }
.mi-md :deep(ul), .mi-md :deep(ol) { margin: 0 0 var(--sp-8); padding-left: var(--sp-16); }
/* Listas aninhadas: um recuo por nível, marcador diferente no 2º e no 3º, e pouco espaço entre itens. */
.mi-md :deep(li + li) { margin-top: var(--sp-2); }
.mi-md :deep(li > ul), .mi-md :deep(li > ol) { margin: var(--sp-2) 0 0; }
.mi-md :deep(ul ul) { list-style: circle; }
.mi-md :deep(ul ul ul) { list-style: square; }
.mi-md :deep(ol ol) { list-style: lower-alpha; }
.mi-md :deep(code) { font-family: var(--font-mono, ui-monospace, monospace); font-size: var(--fs-small); background: var(--bg-float); border-radius: var(--r-sm); padding: 0 var(--sp-4); }
.mi-md :deep(pre) { margin: 0 0 var(--sp-8); padding: var(--sp-8); background: var(--bg-float); border-radius: var(--r-md); overflow-x: auto; font-size: var(--fs-small); }
.mi-md :deep(strong) { font-weight: var(--fw-strong); }
.mi-md :deep(.mi-mind-link) { color: var(--accent); cursor: pointer; text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 2px; }
.mi-md :deep(.mi-ent), .mi-md :deep(.mi-chip) { padding: 0 var(--sp-4); border-radius: var(--r-sm); text-decoration: none; }
.mi-md :deep(.mi-view-card) { display: flex; align-items: center; gap: var(--sp-8); margin: var(--sp-4) 0; padding: var(--sp-8) var(--sp-12); border: 1px solid var(--bd); border-radius: var(--r-lg); background: var(--bg-card); color: var(--text); cursor: pointer; text-decoration: none; }
.mi-md :deep(.mi-view-card:hover), .mi-md :deep(.mi-view-card:focus-visible) { background: var(--ov-05); border-color: var(--accent); }
.mi-md :deep(.mi-view-card svg) { flex: none; }
.mi-md :deep(.mi-view-text) { display: flex; flex-direction: column; min-width: 0; }
.mi-md :deep(.mi-view-name) { font-weight: var(--fw-strong); }
.mi-md :deep(.mi-view-line) { font-size: var(--fs-small); color: var(--text-muted); }
.mi-md :deep(.mi-cycle-chip) { display: inline-flex; align-items: center; gap: var(--sp-8); }
.mi-md :deep(.mi-src-slot), .mi-md :deep(.mi-plan-slot) { display: inline-block; vertical-align: middle; max-width: 100%; margin: var(--sp-2) var(--sp-4); line-height: var(--lh-snug); }
.mi-md :deep(.mi-cycle-slot), .mi-md :deep(.mi-agent-slot) { display: inline-block; vertical-align: middle; margin: 0 var(--sp-4); }
.mi-md :deep(.mi-ent-slot:has(.mi-belief)) { display: inline-block; vertical-align: middle; max-width: 100%; margin: var(--sp-2) var(--sp-4); line-height: var(--lh-snug); }
.mi-md :deep(.mi-ent-cycle) { background: var(--ov-08); color: var(--text); }
.mi-md :deep(.mi-ent-belief), .mi-md :deep(.mi-chip-belief) { background: var(--ok-tint); color: var(--ok); }
.mi-md :deep(.mi-ent-intention) { background: var(--violet-tint); color: var(--violet); }
.mi-md :deep(.mi-ent-intendedMeans), .mi-md :deep(.mi-chip-goal), .mi-md :deep(.mi-chip-test) { background: var(--pink-tint); color: var(--pink); }
.mi-md :deep(.mi-ent-event) { background: var(--orange-tint); color: var(--orange); }
.mi-md :deep(.mi-ent-message) { background: var(--blue-tint-soft); color: var(--blue); }
.mi-md :deep(.mi-ent-plan) { background: var(--warn-tint-strong); color: var(--warn); }
.mi-md :deep(.mi-ent-action), .mi-md :deep(.mi-chip-action) { background: var(--danger-tint); color: var(--danger); }
.mi-md :deep(.mi-h) { margin: var(--sp-12) 0 var(--sp-4); font-weight: var(--fw-strong); color: var(--text); line-height: var(--lh-snug); }
.mi-md :deep(.mi-h:first-child) { margin-top: 0; }
.mi-md :deep(.mi-h1) { font-size: var(--fs-lead); font-weight: var(--fw-strong); padding-bottom: var(--sp-4); border-bottom: 1px solid var(--bd); }
.mi-md :deep(.mi-h2) { font-size: var(--fs-lead); font-weight: var(--fw-strong); }
.mi-md :deep(.mi-h3) { font-size: var(--fs-body); }
.mi-md :deep(.mi-h4), .mi-md :deep(.mi-h5), .mi-md :deep(.mi-h6) { font-size: var(--fs-body); color: var(--text-muted); }
.mi-md :deep(hr) { border: 0; border-top: 1px solid var(--bd); margin: var(--sp-12) 0; }
.mi-md :deep(blockquote) { margin: 0 0 var(--sp-8); padding: var(--sp-4) var(--sp-12); border-left: 3px solid var(--bd); color: var(--text-muted); }
.mi-md :deep(.mi-callout) { margin: 0 0 var(--sp-8); padding: var(--sp-8) var(--sp-12); border-left: 3px solid var(--accent); border-radius: 0 var(--r-md) var(--r-md) 0; background: var(--ov-05); }
.mi-md :deep(.mi-callout-title) { font-weight: var(--fw-strong); font-size: var(--fs-small); text-transform: uppercase; letter-spacing: .04em; margin-bottom: var(--sp-4); color: var(--accent); }
.mi-md :deep(.mi-callout-tip) { border-left-color: var(--ok); }
.mi-md :deep(.mi-callout-tip .mi-callout-title) { color: var(--ok); }
.mi-md :deep(.mi-callout-important) { border-left-color: var(--violet); }
.mi-md :deep(.mi-callout-important .mi-callout-title) { color: var(--violet); }
.mi-md :deep(.mi-callout-warning) { border-left-color: var(--warn); }
.mi-md :deep(.mi-callout-warning .mi-callout-title) { color: var(--warn); }
.mi-md :deep(.mi-callout-caution) { border-left-color: var(--danger); }
.mi-md :deep(.mi-callout-caution .mi-callout-title) { color: var(--danger); }
.mi-md :deep(.mi-callout > :last-child) { margin-bottom: 0; }
.mi-md :deep(.mi-code-block) { margin: 0 0 var(--sp-8); border: 1px solid var(--bd); border-radius: var(--r-lg); overflow: hidden; }
.mi-md :deep(.mi-code-head) { display: flex; align-items: center; justify-content: space-between; padding: var(--sp-4) var(--sp-8); background: var(--ov-05); font-size: var(--fs-small); color: var(--text-muted); }
.mi-md :deep(.mi-code-copy) { font: inherit; color: inherit; background: none; border: 0; border-radius: var(--r-sm); padding: 0 var(--sp-4); cursor: pointer; }
.mi-md :deep(.mi-code-copy:hover) { background: var(--ov-08); color: var(--text); }
.mi-md :deep(.mi-code-block pre) { margin: 0; border-radius: 0; }
.mi-md :deep(.mi-code-block code) { background: none; padding: 0; }
.mi-md :deep(.mi-mind-link:hover) { text-decoration-style: solid; }
.mi-md :deep(.mi-table-wrap) { margin: 0 0 var(--sp-8); overflow-x: auto; border: 1px solid var(--bd); border-radius: var(--r-lg); }
.mi-md :deep(table) { width: 100%; border-collapse: collapse; font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
.mi-md :deep(th), .mi-md :deep(td) { padding: var(--sp-8); vertical-align: top; }
.mi-md :deep(th) { font-weight: var(--fw-strong); color: var(--text); white-space: nowrap; text-align: left; border-bottom: 1px solid var(--bd); }
.mi-md :deep(tbody tr + tr td) { border-top: 1px solid var(--bd); }
.mi-md :deep(.mi-table-wrap:last-child) { margin-bottom: 0; }
.mi-chat-assistant .mi-md { white-space: normal; }

/* O botão do modelo usa o padding e o gap padrão do .mi-btn. */
.mi-chat-ctx { width: 300px; max-width: calc(100vw - 24px); padding: var(--sp-12); gap: var(--sp-8); }
.mi-chat-ctx-head { display: flex; justify-content: space-between; gap: var(--sp-8); font-size: var(--fs-small); color: var(--text-muted); }
.mi-chat-ctx-head strong { color: var(--text); font-weight: var(--fw-strong); }
.mi-chat-ctx-total { margin: 0; font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
.mi-chat-ctx-total em { color: var(--text-muted); font-style: normal; }
.mi-chat-ctx-bar { display: flex; height: 8px; border-radius: var(--r-sm); overflow: hidden; background: var(--bg-main); }
.mi-chat-ctx-bar span { min-width: 1px; }
.mi-chat-ctx-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sp-4); font-size: var(--fs-small); font-variant-numeric: tabular-nums; }
.mi-chat-ctx-list li { display: flex; align-items: center; gap: var(--sp-8); }
.mi-chat-ctx-list i { width: 8px; height: 8px; border-radius: var(--r-sm); flex-shrink: 0; }
.mi-chat-ctx-free { background: var(--bg-main); border: 1px solid var(--bd); box-sizing: border-box; }
.mi-chat-ctx-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-chat-ctx-note { margin: 0; font-size: var(--fs-caption); color: var(--text-muted); }
</style>
