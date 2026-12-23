<script setup lang="ts">
import ChatGptUsageCard from './ChatGptUsageCard.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { formatBytes } from '@/shared/domain/entities'
import { Button, Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useAiStore } from '@/stores/ai.store'
import { TEXT_SIZES, useLayoutStore } from '@/stores/layout.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import { DEFAULT_RETENTION, MAX_RETENTION, MIN_RETENTION, useSettings } from '../composables/useSettings'

/** Settings no canto: tema, horizonte do histórico, orçamento de memória, retenção por agente e poda (as métricas têm o botão delas). */
const layout = useLayoutStore()
const ai = useAiStore()
/** Quando o navegador não abre sozinho, o link do login fica aqui. */
const manualUrl = ref<string | null>(null)
async function connect() {
  manualUrl.value = await ai.connectChatGpt('settings')
}
async function cancelSignIn() {
  manualUrl.value = null
  await ai.cancelChatGptSignIn()
}
const ui = useUiStore()
const session = useSessionStore()
const { agents } = storeToRefs(session)
const s = useSettings()
const uiVersion = __MIND_UI_VERSION__

type Tab = 'appearance' | 'chatgpt' | 'history' | 'agents' | 'prune' | 'about'
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'appearance', label: 'Appearance', icon: 'sun' },
  { key: 'chatgpt', label: 'ChatGPT', icon: 'chat' },
  { key: 'history', label: 'History', icon: 'cycle' },
  { key: 'agents', label: 'Agents', icon: 'agents' },
  { key: 'prune', label: 'Prune', icon: 'trash' },
  { key: 'about', label: 'About', icon: 'info' },
]
const tab = ref<Tab>(TABS.some((t) => t.key === ui.settingsTab) ? (ui.settingsTab as Tab) : 'appearance')
ui.settingsTab = null

const targets = computed(() => [{ value: '*', label: 'All agents' }, ...agents.value.map((a) => ({ value: a.name, label: a.name }))])
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') ui.popover = null
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const liveOld = computed(() => (s.settings.value?.liveBeyondHorizon ?? []).filter((l) => l.count > 0))
</script>

<template>
  <div style="position: absolute; inset: 0; z-index: 40; background: var(--scrim)" @click="ui.popover = null" />
  <div role="dialog" aria-label="Settings" class="mi-dialog mi-settings mi-settings-lg mi-settings-nav">
    <div class="mi-ph"><h2 style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="settings" />Settings</h2><button type="button" class="mi-btn mi-icon" title="Close" aria-label="Close" style="margin-left: auto; border-color: transparent; color: var(--text-muted)" @click="ui.popover = null"><Icon name="close" /></button></div>
    <div class="mi-setframe">
    <nav class="mi-setnav" aria-label="Settings groups">
      <button v-for="t in TABS" :key="t.key" type="button" :aria-current="tab === t.key ? 'page' : undefined" @click="tab = t.key"><Icon :name="t.icon" />{{ t.label }}</button>
    </nav>
    <div class="mi-setbody">
      <div v-show="tab === 'appearance'" class="mi-setrow" style="height: 28px"><span style="font-weight: 500">Theme</span>
        <button type="button" role="switch" :aria-checked="layout.theme === 'dark'" :title="layout.theme === 'dark' ? 'Back to light mode' : 'Turn on dark mode'" aria-label="Theme" class="mi-switch" @click="layout.toggleTheme()">
          <span class="mi-knob" :style="{ left: layout.theme === 'dark' ? '22px' : '2px' }"><Icon :name="layout.theme === 'dark' ? 'moon' : 'sun'" /></span>
        </button>
      </div>
      <div v-show="tab === 'appearance'" class="mi-setrow" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: 500">Text size</span><span class="mi-muted" style="line-height: 1.4">Scales the text of the whole interface; the layout keeps its size.</span></div>
        <div role="radiogroup" aria-label="Text size" style="display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sp-4)">
          <Button v-for="t in TEXT_SIZES" :key="t.key" role="radio" :aria-checked="layout.textSize === t.key" :variant="layout.textSize === t.key ? 'primary' : 'default'" @click="layout.textSize = t.key">{{ t.label }}</Button>
        </div>
      </div>
      <div v-show="tab === 'appearance'" class="mi-setrow" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: 500">Reduce animations</span><span class="mi-muted" style="line-height: 1.4">Turns off decorative movement; messages, goals and logs stay, without transitions.</span></div>
        <button type="button" role="switch" :aria-checked="layout.reduceMotion" aria-label="Reduce animations" class="mi-switch" @click="layout.toggleReduceMotion()">
          <span class="mi-knob" :style="{ left: layout.reduceMotion ? '22px' : '2px' }" />
        </button>
      </div>

      <p v-if="s.error.value" class="mi-warnbox" role="alert" style="border-radius: var(--r-md)">{{ s.error.value }}</p>
      <p v-if="s.notice.value" class="mi-notebox" role="status">{{ s.notice.value }}</p>

      <section v-show="tab === 'history'" class="mi-setsec">
        <div class="mi-setrow" style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-horizon" style="font-weight: 500">History horizon</label><div class="mi-muted" style="line-height: 1.4; max-width: 380px">Older cycles are pruned: logs, messages, the Reasoning trace and finished entities. Live entities are never pruned.</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><input id="mi-horizon" v-model="s.retention.value" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" class="mi-numin" :class="s.retentionInvalid.value && 'mi-bad'" style="width: 84px" /><span class="mi-muted">cycles</span></span>
        </div>
        <div class="mi-setrow" style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-budget" style="font-weight: 500">Memory budget</label><div class="mi-muted" style="line-height: 1.4; max-width: 380px">{{ formatBytes(s.budgetBytes.value || 0) }} for the history of all agents; default 10% of the heap.</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><input id="mi-budget" v-model="s.budgetMib.value" type="number" min="1" class="mi-numin" :class="s.budgetInvalid.value && 'mi-bad'" style="width: 84px" /><span class="mi-muted">MiB</span></span>
        </div>
        <div v-if="liveOld.length" role="status" class="mi-warnbox" style="border: 1px solid var(--warn); border-radius: var(--r-md); line-height: 1.4">
          <span>Live entities older than the horizon:</span>
          <div v-for="l in liveOld" :key="l.agent">{{ l.agent }}: {{ l.count }}<span v-if="l.oldest"> (oldest {{ l.oldest.type }} since cycle {{ l.oldest.sinceCycle }})</span></div>
        </div>
        <div v-if="s.confirmSave.value" class="mi-dangerbox">
          <span><b>This cannot be undone.</b> Lowering the horizon or the budget deletes history.</span>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="primary" @click="s.save(true)">Save and prune</Button><button type="button" class="mi-btn" style="border: 1px solid var(--bd-idle) !important" @click="s.confirmSave.value = false">Cancel</button></div>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--sp-12)">
          <span class="mi-muted" style="line-height: 1.4">Whichever limit comes first applies.</span>
          <span style="display: flex; gap: var(--sp-4); flex-shrink: 0">
          <Button variant="primary" :disabled="!s.dirty.value || s.retentionInvalid.value || s.budgetInvalid.value" @click="s.save()">Save</Button>
          <button v-if="s.settings.value && s.settings.value.retentionCycles !== DEFAULT_RETENTION" type="button" class="mi-btn" style="border: 1px solid var(--bd-idle) !important" @click="s.retention.value = DEFAULT_RETENTION">Restore default ({{ DEFAULT_RETENTION }})</button>
          </span>
        </div>
      </section>

      <section v-if="s.settings.value" v-show="tab === 'agents'" class="mi-setsec">
        <strong style="font-weight: 500">Retention per agent</strong>
        <div v-for="a in s.settings.value.agents" :key="a.agent" style="display: flex; flex-direction: column; gap: var(--sp-2)">
          <div class="mi-setrow"><span style="color: var(--text-muted)">{{ a.agent }}<span v-if="a.overridden" class="mi-count" style="margin-left: var(--sp-4)">override</span></span>
            <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><input v-model="s.overrides.value[a.agent]" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" class="mi-numin" style="width: 72px" /><button type="button" class="mi-btn" style="height: 24px; border: 1px solid var(--bd-idle) !important" @click="s.saveOverride(a.agent)">Apply</button><button v-if="a.overridden" type="button" class="mi-btn mi-icon mi-x" title="Back to the default" aria-label="Back to the default" style="width: 24px; height: 24px" @click="s.resetOverride(a.agent)"><Icon name="close" /></button></span>
          </div>
          <div v-if="s.windowWarning(a.agent, a.retentionCycles)" class="mi-muted" style="color: var(--warn); line-height: 1.4">{{ s.windowWarning(a.agent, a.retentionCycles) }}</div>
        </div>
      </section>

      <section v-show="tab === 'chatgpt'" class="mi-setsec">
        <template v-if="ai.chatgpt?.connected">
          <div class="mi-setrow"><span style="font-weight: 500">Account</span><span class="mi-muted">{{ ai.chatgpt.email ?? 'ChatGPT account' }}</span></div>
          <p v-if="!ai.chatgpt.planUsage" class="mi-warnbox" role="alert" style="border-radius: var(--r-md)">This sign-in did not grant the use of the ChatGPT plan.</p>
          <div class="mi-setrow"><span style="font-weight: 500">Default model</span>
            <select v-model="ai.model" class="mi-numin" style="width: 160px" aria-label="Default model"><option v-for="m in ai.models" :key="m.name" :value="m.name">{{ m.label ?? m.name }}</option></select>
          </div>
          <p v-if="ai.modelsError" class="mi-warnbox" role="alert" style="border-radius: var(--r-md)">Could not list the models: {{ ai.modelsError }}</p>
          <div v-else-if="!ai.models.length" class="mi-muted">No models listed.</div>
          <div v-else class="mi-muted">Context window: {{ ai.contextWindow.toLocaleString() }} tokens{{ ai.contextWindowEstimated ? ' (estimated)' : '' }}.</div>
          <ChatGptUsageCard />
          <div style="display: flex; justify-content: flex-end"><Button variant="primary" @click="ai.disconnectChatGpt()">Disconnect</Button></div>
        </template>
        <template v-else>
          <div class="mi-muted" style="line-height: 1.4">Sign in to use the plan of your own ChatGPT account in the AI features of the Mind Inspector. Limits are shared with ChatGPT; see ChatGPT Settings → Usage.</div>
          <p v-if="ai.chatgpt && !ai.chatgpt.storageAvailable" class="mi-warnbox" role="alert" style="border-radius: var(--r-md)">This machine cannot protect the credentials, so sign-in is disabled.</p>
          <div style="display: flex; align-items: center; gap: var(--sp-4)">
            <Button variant="primary" :loading="ai.waiting ? true : undefined" :disabled="!!ai.chatgpt && !ai.chatgpt.storageAvailable" @click="connect()">{{ ai.waiting ? 'Waiting for the browser…' : 'Continue with ChatGPT' }}</Button>
            <template v-if="ai.waiting">
              <Button @click="connect()">Open the sign-in page again</Button>
              <Button @click="cancelSignIn()">Cancel</Button>
            </template>
          </div>
          <div v-if="manualUrl" class="mi-muted">The browser did not open. <a :href="manualUrl" target="_blank" rel="noopener noreferrer">Open the sign-in page</a></div>
        </template>
        <p v-if="ai.chatgptError" class="mi-warnbox" role="alert" style="border-radius: var(--r-md)">{{ ai.chatgptError }}</p>
      </section>
      <section v-show="tab === 'prune'" class="mi-setsec">
        <strong style="font-weight: 500">Manual prune</strong>
        <div class="mi-muted" style="line-height: 1.4">Deletes history older than the chosen cycle. It cannot be undone, and the agent applies it at the end of its next cycle.</div>
        <div v-if="s.pruneNoop.value" class="mi-muted">That cycle is below the current horizon: nothing to prune.</div>
        <div style="display: flex; align-items: center; justify-content: flex-end; gap: var(--sp-4)">
          <select v-model="s.pruneTarget.value" class="mi-numin" style="width: 110px"><option v-for="t in targets" :key="t.value" :value="t.value">{{ t.label }}</option></select>
          <input v-model="s.pruneUntil.value" type="number" min="0" placeholder="from cycle" class="mi-numin" style="width: 84px" aria-label="Keep from cycle" />
          <button type="button" class="mi-btn" :disabled="s.pruneInvalid.value || s.pruneNoop.value" style="border: 1px solid var(--danger) !important; color: var(--danger)" @click="s.confirmPrune.value = true">Prune…</button>
        </div>
        <div v-if="s.confirmPrune.value" class="mi-dangerbox">
          <span><b>This cannot be undone.</b> Deleted:</span>
          <ul style="margin: 0; padding-left: var(--sp-16)"><li v-for="r in s.pruneRanges.value" :key="r.agent">{{ r.agent }}: cycles {{ r.from }} to {{ r.until - 1 }} ({{ r.count }})</li></ul>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="primary" @click="s.pruneNow()">Confirm prune</Button><button type="button" class="mi-btn" style="border: 1px solid var(--bd-idle) !important" @click="s.confirmPrune.value = false">Cancel</button></div>
        </div>
        <div v-for="r in s.pruneStatus.value" :key="r.agent" role="status" style="display: flex; align-items: center; gap: var(--sp-8)">{{ r.agent }} up to {{ r.until }}<span class="mi-count">{{ r.applied ? 'applied' : 'requested' }}</span></div>
        <div v-if="s.pruneRequested.value && !s.pruneRequested.value.length" class="mi-muted">No request made: the agents have no closed cycle yet.</div>
      </section>


      <div v-show="tab === 'about'" class="mi-about">
      <div class="mi-setsec" style="color: var(--text-muted); font-size: var(--fs-xs)">
        <div style="display: flex; justify-content: space-between"><span>Mind API</span><span>{{ session.mas?.versions.mind ?? '' }}</span></div>
        <div style="display: flex; justify-content: space-between"><span>Mind UI</span><span>{{ uiVersion }}</span></div>
        <div style="display: flex; justify-content: space-between"><span>Jason</span><span>{{ session.mas?.versions.jason ?? '' }}</span></div>
      </div>
      <p class="mi-credit">Developed by <a href="https://github.com/gabrielramosalv" target="_blank" rel="noopener noreferrer">Gabriel Lima</a><br>Built on <a href="https://jason-lang.github.io/" target="_blank" rel="noopener noreferrer">Jason</a>, by Jomi F. Hübner and Rafael H. Bordini</p>
      </div>
    </div>
    </div>
  </div>
</template>
