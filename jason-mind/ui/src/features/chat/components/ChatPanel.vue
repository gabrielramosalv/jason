<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { Icon, IconButton, RingButton } from '@/shared/ui'
import { agentDot } from '@/features/agents/domain/agent-status'
import { renderMarkdown } from '../domain/markdown'
import ThinkingIndicator from './ThinkingIndicator.vue'
import { useChatStore } from '@/stores/chat.store'
import { useSessionStore } from '@/stores/session.store'

/**
 * Chat com um ou mais agentes. Cada pergunta leva o estado mental de cada agente escolhido (o ciclo mostrado na UI
 * para o agente aberto e o mais novo para os demais), no formato Mind State v2, montado pelo Mind API, mais o harness. O "+" escolhe os agentes
 * e o texto discreto abaixo da caixa escolhe o modelo.
 */
const chat = useChatStore()
const session = useSessionStore()

/** Mais agentes que isso estouram o contexto do modelo. */
const MAX_AGENTS = 6

/** O agente selecionado na barra lateral (no "All agents", o em foco); nulo quando não há nenhum. */
const followed = computed(() => (session.allAgents ? session.focused : session.selectedAgent) ?? null)
/** Os agentes da pergunta: os escolhidos no chat; sem escolha, o da barra lateral ou, se não há, todos (até o limite). */
const targets = computed(() => {
  const names = chat.agents ?? (followed.value ? [followed.value] : session.agents.map((a) => a.name).slice(0, MAX_AGENTS))
  return names.filter((n) => session.agents.some((a) => a.name === n))
})
const chips = computed(() => targets.value.map((n) => session.agents.find((a) => a.name === n)!))

const draft = ref('')
const notice = ref<string | null>(null)
const agentMenu = ref(false)
const modelMenu = ref(false)
const slow = ref(false)
let slowTimer: number | undefined
watch(() => chat.busy, (b) => {
  window.clearTimeout(slowTimer)
  slow.value = false
  if (b) slowTimer = window.setTimeout(() => (slow.value = true), 8000)
}, { immediate: true })
onBeforeUnmount(() => window.clearTimeout(slowTimer))
const meterOpen = ref(false)
/** Posição fixa do popover aberto, ancorado acima do botão, para não ser cortado pelo painel. */
const popStyle = ref<Record<string, string>>({})
function openAbove(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  popStyle.value = { position: 'fixed', right: `${Math.max(8, window.innerWidth - r.right)}px`, bottom: `${window.innerHeight - r.top + 6}px`, left: 'auto', top: 'auto' }
}
const PALETTE = ['var(--c-0000ff)', 'var(--c-098658)', 'var(--c-d39b2a)', 'var(--c-af00db)', 'var(--c-0e6674)', 'var(--c-b4540a)', 'var(--c-6d3aa6)', 'var(--c-1d4f91)']
const CHARS_PER_TOKEN = 3
const lastStats = computed(() => chat.context?.stats ?? null)
const totalChars = computed(() => (chat.context ? chat.context.parts.reduce((n, p) => n + p.chars, 0) : 0))
const perChar = computed(() => (lastStats.value && totalChars.value ? lastStats.value.promptEvalCount / totalChars.value : 1 / CHARS_PER_TOKEN))
const partTokens = computed(() => (chat.context?.parts ?? []).map((p, i) => ({ ...p, tokens: Math.round(p.chars * perChar.value), color: PALETTE[i % PALETTE.length]! })))
const promptTokens = computed(() => (lastStats.value ? lastStats.value.promptEvalCount : partTokens.value.reduce((n, p) => n + p.tokens, 0)))
const answerTokens = computed(() => lastStats.value?.evalCount ?? 0)
const usedTokens = computed(() => promptTokens.value + answerTokens.value)
const usedPct = computed(() => Math.min(100, Math.round((usedTokens.value / Math.max(1, chat.numCtx)) * 100)))
const freeTokens = computed(() => Math.max(0, chat.numCtx - usedTokens.value))
const nearLimit = computed(() => usedPct.value >= 80)
function onEsc(e: KeyboardEvent) {
  if (e.key === 'Escape' && chat.showSettings) chat.showSettings = false
}
const scroller = ref<HTMLElement | null>(null)
const field = ref<HTMLTextAreaElement | null>(null)

const SINGLE_SUGGESTIONS = [
  'O que o agente está fazendo agora e por quê?',
  'Por que este plano foi escolhido neste ciclo?',
  'Alguma intenção está presa em laço ou repetindo uma falha?',
  'De onde veio cada crença importante (percepção, outro agente ou nota própria)?',
  'Explique o ciclo de raciocínio e diga em qual passo o agente está.',
]
const MULTI_SUGGESTIONS = [
  'Resuma em uma linha o que cada agente está fazendo agora.',
  'Quais agentes estão parados e por quê?',
  'Algum agente está preso em laço ou repetindo uma falha?',
  'O que cada agente soube por mensagem de outro agente?',
]
const suggestions = computed(() => (targets.value.length > 1 ? MULTI_SUGGESTIONS : SINGLE_SUGGESTIONS))

function toggleAgent(name: string) {
  const on = targets.value.includes(name)
  if (!on && targets.value.length >= MAX_AGENTS) {
    notice.value = `No máximo ${MAX_AGENTS} agentes por pergunta.`
    return
  }
  notice.value = null
  chat.agents = on ? targets.value.filter((n) => n !== name) : [...targets.value, name]
}

/** Ciclo do estado de cada agente: o mostrado na UI para o agente aberto, o mais novo para os demais. */
const cycleOf = (name: string) => (!session.allAgents && name === session.selectedAgent ? session.cycle : null)

const canSend = computed(() => !!draft.value.trim() && targets.value.length > 0 && !chat.busy)

async function submit(text = draft.value) {
  if (!text.trim() || !targets.value.length || chat.busy) return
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
const ctxLabel = (n?: number) => (n ? `${Math.round(n / 1024)}k` : '')

watch(() => [chat.turns.length, chat.turns[chat.turns.length - 1]?.content], async () => {
  await nextTick()
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight })
})
chat.consumeSignInResult()
if (chat.models.length === 0) void chat.refreshModels()
const manualUrl = ref<string | null>(null)
async function connectChatGpt() {
  manualUrl.value = await chat.connectChatGpt()
}
</script>

<template>
  <div class="mi-chat" aria-label="Chat with the agent" data-tour="chat" @keydown="onEsc">
    <template v-if="chat.showSettings">
    <div class="mi-scrim" @click="chat.showSettings = false" />
    <section class="mi-pop mi-chat-settings" aria-label="Chat settings">
      <div class="mi-chat-provider" role="radiogroup" aria-label="Provider">
        <button type="button" role="radio" class="mi-btn" :aria-checked="chat.provider === 'ollama'" :class="{ 'is-selected': chat.provider === 'ollama' }" @click="chat.provider = 'ollama'">Ollama</button>
        <button type="button" role="radio" class="mi-btn" :aria-checked="chat.provider === 'chatgpt'" :class="{ 'is-selected': chat.provider === 'chatgpt' }" @click="chat.provider = 'chatgpt'">ChatGPT</button>
      </div>
      <template v-if="chat.provider === 'ollama'">
        <label>Ollama URL<input v-model.lazy="chat.baseUrl" type="text" autofocus spellcheck="false" @change="chat.refreshModels()" /></label>
        <label>Context (num_ctx)<input v-model.number="chat.numCtx" type="number" min="2048" step="2048" /></label>
        <label>Temperature<input v-model.number="chat.temperature" type="number" min="0" max="2" step="0.1" /></label>
      </template>
      <template v-else>
        <template v-if="chat.chatgpt?.connected">
          <p class="mi-chat-account">Connected as <strong>{{ chat.chatgpt.email ?? 'ChatGPT account' }}</strong></p>
          <p v-if="!chat.chatgpt.planUsage" class="mi-chat-error">This sign-in did not grant the use of the ChatGPT plan.</p>
          <label>Context (num_ctx, used only by the meter)<input v-model.number="chat.numCtx" type="number" min="2048" step="2048" /></label>
          <button type="button" class="mi-btn" @click="chat.disconnectChatGpt()">Disconnect</button>
        </template>
        <template v-else>
          <p v-if="chat.chatgpt && !chat.chatgpt.storageAvailable" class="mi-chat-error">This machine cannot protect the credentials, so sign-in is disabled.</p>
          <button type="button" class="mi-btn" :disabled="!!chat.chatgpt && !chat.chatgpt.storageAvailable" @click="connectChatGpt()">Continue with ChatGPT</button>
          <p v-if="chat.chatgpt?.pending" class="mi-chat-account">Waiting for the sign-in in the browser… <button type="button" class="mi-btn" @click="chat.refreshModels()">Check again</button></p>
          <p v-if="manualUrl" class="mi-chat-account">The browser did not open. <a :href="manualUrl" target="_blank" rel="noopener noreferrer">Open the sign-in page</a></p>
        </template>
        <p class="mi-chat-account">Uses the plan of your own ChatGPT account. Limits are shared with ChatGPT; see ChatGPT Settings → Usage.</p>
        <p v-if="chat.chatgptError" class="mi-chat-error">{{ chat.chatgptError }}</p>
      </template>
      <p v-if="chat.modelsError" class="mi-chat-error">Could not list the models: {{ chat.modelsError }}</p>
    </section>
    </template>

    <div ref="scroller" class="mi-chat-list">
      <div v-if="!chat.turns.length" class="mi-chat-empty">
        <p>Ask about the mental state of <strong>{{ targets.length ? targets.join(', ') : 'an agent' }}</strong>. Each question carries their beliefs, intentions and events.</p>
        <button v-for="s in suggestions" :key="s" type="button" class="mi-chat-suggest" :disabled="!targets.length || chat.busy" @click="submit(s)">{{ s }}</button>
      </div>
      <div v-for="(t, i) in chat.turns" :key="i" class="mi-chat-turn" :class="[`mi-chat-${t.role}`, { 'mi-chat-failed': t.error }]">
        <div v-if="t.role === 'assistant' && !t.error && t.content" class="mi-chat-text mi-md" v-html="renderMarkdown(t.content)" />
        <ThinkingIndicator v-else-if="t.role === 'assistant' && !t.content && chat.busy && i === chat.turns.length - 1" :slow="slow" />
        <div v-else class="mi-chat-text">{{ t.content }}</div>
        <div v-if="t.stats" class="mi-chat-meta">{{ t.agents?.join(', ') }} · {{ (t.stats.totalMs / 1000).toFixed(1) }} s · {{ t.stats.promptEvalCount }} + {{ t.stats.evalCount }} tokens</div>
      </div>
    </div>

    <div class="mi-chat-composer-wrap">
      <p v-if="notice" class="mi-chat-error">{{ notice }}</p>
      <div class="mi-chat-composer">
        <textarea ref="field" v-model="draft" rows="2" :disabled="!targets.length" placeholder="Ask about the agents…" @input="grow" @keydown="onKey" />
        <div class="mi-chat-actions">
          <div class="mi-chat-left">
          <div style="position: relative">
            <button type="button" class="mi-btn mi-icon" title="Add agents" aria-label="Add agents" aria-haspopup="listbox" :aria-expanded="agentMenu" @click="agentMenu = !agentMenu; modelMenu = false"><Icon name="plus-lg" :size="14" /></button>
            <template v-if="agentMenu">
              <div class="mi-scrim" @click="agentMenu = false" />
              <div role="listbox" aria-multiselectable="true" aria-label="Agents" class="mi-pop mi-chat-pop" style="left: 0; bottom: 38px; min-width: 210px">
                <button v-for="a in session.agents" :key="a.name" type="button" role="option" :aria-selected="targets.includes(a.name)" class="mi-row" :style="{ ...(targets.includes(a.name) ? { background: 'var(--sel-bg)' } : {}), height: '28px', padding: '0 var(--sp-12)', gap: 'var(--sp-8)' }" @click="toggleAgent(a.name)">
                  <span class="mi-dot" :style="{ background: agentDot(a) }" />
                  <strong style="font-weight: 500">{{ a.name }}</strong>
                  <span style="margin-left: auto; padding-left: var(--sp-16); color: var(--c-8a8f99); font-size: 11.5px; font-variant-numeric: tabular-nums; display: inline-flex; align-items: center; gap: var(--sp-4)" title="cycles"><Icon name="cycle" :size="11" />{{ a.newestCycle ?? 0 }}</span>
                  <Icon v-if="targets.includes(a.name)" name="check" :size="12" />
                </button>
                <p v-if="!session.agents.length" class="mi-empty">No agents registered yet</p>
              </div>
            </template>
          </div>
          <div v-if="chips.length" class="mi-chat-chips">
            <button v-for="a in chips" :key="a.name" type="button" class="mi-btn mi-chat-chip" :title="`Remove ${a.name}`" :aria-label="`Remove ${a.name}`" @click="toggleAgent(a.name)">
              <span class="mi-dot" :style="{ background: agentDot(a) }" />{{ a.name }}
              <Icon name="close" :size="10" />
            </button>
          </div>
          </div>
          <div class="mi-chat-right">
            <div style="position: relative">
              <RingButton :percent="usedPct" :title="`Context window: ${usedPct}% of num_ctx`" label="Context window" :expanded="meterOpen" @click="openAbove($event); meterOpen = !meterOpen; modelMenu = false; agentMenu = false" />
              <Teleport to=".mi-root"><template v-if="meterOpen">
                <div class="mi-scrim" @click="meterOpen = false" />
                <div role="dialog" aria-label="Context window" class="mi-pop mi-chat-ctx" :style="popStyle">
                  <div class="mi-chat-ctx-head"><strong>Context window</strong><span>{{ chat.model }} · num_ctx {{ chat.numCtx.toLocaleString() }}</span></div>
                  <p v-if="!chat.context" class="mi-empty">Send a question to measure the context.</p>
                  <template v-else>
                    <p class="mi-chat-ctx-total">{{ usedTokens.toLocaleString() }} / {{ chat.numCtx.toLocaleString() }} tokens ({{ usedPct }}%) <em v-if="!lastStats">estimated</em></p>
                    <div class="mi-chat-ctx-bar" role="img" :aria-label="`${usedPct}% of the context used`">
                      <span v-for="p in partTokens" :key="p.label" :style="{ width: `${(p.tokens / chat.numCtx) * 100}%`, background: p.color }" :title="p.label" />
                      <span v-if="answerTokens" :style="{ width: `${(answerTokens / chat.numCtx) * 100}%`, background: 'var(--c-b4b8c2)' }" title="Answer" />
                    </div>
                    <ul class="mi-chat-ctx-list">
                      <li v-for="p in partTokens" :key="p.label"><i :style="{ background: p.color }" /><span class="mi-chat-ctx-name">{{ p.label }}</span><span>{{ p.tokens.toLocaleString() }}</span></li>
                      <li v-if="answerTokens"><i style="background: var(--c-b4b8c2)" /><span class="mi-chat-ctx-name">Answer</span><span>{{ answerTokens.toLocaleString() }}</span></li>
                      <li><i class="mi-chat-ctx-free" /><span class="mi-chat-ctx-name">Free</span><span>{{ freeTokens.toLocaleString() }}</span></li>
                    </ul>
                    <p class="mi-chat-ctx-note">{{ lastStats ? `Prompt ${lastStats.promptEvalCount.toLocaleString()} + answer ${lastStats.evalCount.toLocaleString()} tokens reported by Ollama; the split by part is estimated from its characters.` : 'Estimated at about 3 characters per token until the first answer.' }}</p>
                    <p v-if="nearLimit" class="mi-chat-error">Over 80% of num_ctx: Ollama drops the excess without warning. Raise num_ctx in the settings or ask about fewer agents.</p>
                  </template>
                </div>
              </template></Teleport>
            </div>
            <div style="position: relative">
              <button type="button" class="mi-btn mi-chat-model" title="Model" aria-label="Model" aria-haspopup="listbox" :aria-expanded="modelMenu" @click="openAbove($event); modelMenu = !modelMenu; agentMenu = false; meterOpen = false">{{ chat.model }}<Icon name="chevron-down" :size="10" /></button>
              <Teleport to=".mi-root"><template v-if="modelMenu">
                <div class="mi-scrim" @click="modelMenu = false" />
                <div role="listbox" aria-label="Models" class="mi-pop mi-chat-pop" :style="{ ...popStyle, width: 'max-content', minWidth: '220px', maxWidth: 'calc(100vw - 24px)' }">
                  <button v-for="m in chat.models" :key="m.name" type="button" role="option" :aria-selected="m.name === chat.model" class="mi-row" :style="{ ...(m.name === chat.model ? { background: 'var(--sel-bg)' } : {}), height: '28px', padding: '0 var(--sp-12)', gap: 'var(--sp-8)' }" @click="chat.model = m.name; modelMenu = false">
                    <strong style="font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{ m.label ?? m.name }}</strong>
                    <span style="margin-left: auto; padding-left: var(--sp-16); color: var(--c-8a8f99); font-size: 11.5px; white-space: nowrap">{{ ctxLabel(m.contextLength) }}</span>
                  </button>
                  <p v-if="!chat.models.length" class="mi-empty">{{ chat.modelsError ?? 'No models listed' }}</p>
                </div>
              </template></Teleport>
            </div>
          <IconButton v-if="!chat.busy" icon="arrow-up" label="Send" strong :muted="!canSend" :selected="canSend" :pressed="canSend" @click="submit()" />
          <IconButton v-else icon="stop-square" label="Stop" strong @click="chat.stop()" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mi-chat { position: relative; box-sizing: border-box; flex: 1 1 0; min-height: 0; min-width: 0; display: flex; flex-direction: column; font-size: 12.5px; color: var(--c-1f2329); }
.mi-chat-sub { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--c-8a8f99); font-size: 11.5px; }
/* Popover de configuração, preso ao canto do painel. */
.mi-chat-settings { top: 40px; right: var(--sp-8); width: min(280px, calc(100% - 16px)); gap: var(--sp-8); padding: var(--sp-12); }
.mi-chat-settings label { display: flex; flex-direction: column; gap: var(--sp-4); font-size: 11.5px; color: var(--c-5b5f6b); }
.mi-chat-settings input { font: inherit; color: inherit; background: transparent; border: 1px solid var(--c-e1e3e8, #e1e3e8); border-radius: 6px; padding: var(--sp-4) var(--sp-8); }
.mi-chat-list { flex: 1 1 0; min-height: 0; overflow-y: auto; padding: var(--sp-12); display: flex; flex-direction: column; gap: var(--sp-12); }
.mi-chat-empty { display: flex; flex-direction: column; gap: var(--sp-8); color: var(--c-5b5f6b); }
.mi-chat-suggest { text-align: left; font: inherit; color: inherit; background: transparent; border: 1px solid var(--c-e1e3e8, #e1e3e8); border-radius: 6px; padding: var(--sp-8) var(--sp-12); cursor: pointer; }
.mi-chat-suggest:hover:not(:disabled) { background: var(--sel-hover); }
.mi-chat-turn { display: flex; flex-direction: column; gap: var(--sp-4); max-width: 92%; }
.mi-chat-user { align-self: flex-end; }
.mi-chat-user .mi-chat-text { background: var(--sel-bg); }
.mi-chat-assistant .mi-chat-text { background: var(--bg-card, #eceef2); }
.mi-chat-failed .mi-chat-text { border: 1px solid #d9534f; }
.mi-chat-text { white-space: pre-wrap; word-break: break-word; line-height: 1.45; padding: var(--sp-8) var(--sp-12); border-radius: 8px; }
.mi-chat-meta { font-size: 10.5px; color: var(--c-8a8f99); padding: 0 var(--sp-4); }
.mi-chat-caret { opacity: 0.6; }
.mi-chat-error { color: #d9534f; font-size: 11px; margin: 0 0 var(--sp-4); }
.mi-chat-composer-wrap { padding: 0 var(--sp-12) var(--sp-8); }
/* Caixa no estilo do Claude: cantos bem arredondados, respiro grande, texto em cima e ações embaixo. */
.mi-chat-composer { display: flex; flex-direction: column; gap: var(--sp-8); padding: var(--sp-12); border: 1px solid var(--c-e1e3e8, #e1e3e8); border-radius: 10px; background: var(--bg-card, #fff); }
.mi-chat-composer textarea:hover, .mi-chat-composer textarea:focus { background: transparent; box-shadow: none; outline: none; }
.mi-chat-composer textarea { width: 100%; box-sizing: border-box; min-height: 44px; max-height: 180px; resize: none; border: none; outline: none; background: transparent; font: inherit; font-size: 13.5px; line-height: 1.5; color: inherit; padding: 0; }
.mi-chat-chips { display: flex; flex-wrap: wrap; gap: var(--sp-4); }
.mi-chat-chip { padding: 0 var(--sp-8); background: var(--sel-hover); }
.mi-chat-chip:hover { background: var(--sel-bg); }
/* A linha de ações quebra: o grupo da direita desce quando o painel é estreito, em vez de passar por cima dos chips. */
.mi-chat-actions { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: var(--sp-8); }
.mi-chat-left { display: flex; align-items: center; flex-wrap: wrap; gap: var(--sp-4); flex: 1 1 120px; min-width: 0; }
.mi-chat-right { display: flex; align-items: center; gap: var(--sp-4); flex-shrink: 0; margin-left: auto; }
.mi-chat-model { border-color: transparent; color: var(--c-8a8f99); }
.mi-chat-provider { display: flex; gap: var(--sp-8); }
.mi-chat-provider .is-selected { background: var(--sel-bg); }
.mi-chat-account { margin: 0; color: var(--c-8a8f99); font-size: 12px; }
.mi-md :deep(p) { margin: 0 0 var(--sp-8); }
.mi-md :deep(p:last-child), .mi-md :deep(ul:last-child), .mi-md :deep(ol:last-child) { margin-bottom: 0; }
.mi-md :deep(ul), .mi-md :deep(ol) { margin: 0 0 var(--sp-8); padding-left: var(--sp-16); }
.mi-md :deep(code) { font-family: var(--font-mono, ui-monospace, monospace); font-size: 11.5px; background: var(--bg-code); border-radius: 4px; padding: 0 var(--sp-4); }
.mi-md :deep(pre) { margin: 0 0 var(--sp-8); padding: var(--sp-8); background: var(--bg-code); border-radius: 6px; overflow-x: auto; font-size: 11.5px; }
.mi-md :deep(strong) { font-weight: 600; }
.mi-chat-assistant .mi-md { white-space: normal; }

/* O botão do modelo usa o padding e o gap padrão do .mi-btn. */
.mi-chat-ctx { width: 300px; max-width: calc(100vw - 24px); padding: var(--sp-12); gap: var(--sp-8); }
.mi-chat-ctx-head { display: flex; justify-content: space-between; gap: var(--sp-8); font-size: 11.5px; color: var(--c-8a8f99); }
.mi-chat-ctx-head strong { color: var(--c-1f2329); font-weight: 600; }
.mi-chat-ctx-total { margin: 0; font-size: 12px; font-variant-numeric: tabular-nums; }
.mi-chat-ctx-total em { color: var(--c-8a8f99); font-style: normal; }
.mi-chat-ctx-bar { display: flex; height: 8px; border-radius: 4px; overflow: hidden; background: var(--bg-code); }
.mi-chat-ctx-bar span { min-width: 1px; }
.mi-chat-ctx-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sp-4); font-size: 11.5px; font-variant-numeric: tabular-nums; }
.mi-chat-ctx-list li { display: flex; align-items: center; gap: var(--sp-8); }
.mi-chat-ctx-list i { width: 8px; height: 8px; border-radius: 2px; flex-shrink: 0; }
.mi-chat-ctx-free { background: var(--bg-code); border: 1px solid var(--c-e1e3e8); box-sizing: border-box; }
.mi-chat-ctx-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mi-chat-ctx-note { margin: 0; font-size: 10.5px; color: var(--c-8a8f99); }
</style>
