<script setup lang="ts">
import SettingRow from '@/shared/components/SettingRow.vue'
import DialogHeader from '@/shared/components/DialogHeader.vue'
import Notice from '@/shared/components/Notice.vue'
import Count from '@/shared/components/Count.vue'
import ChatGptUsageCard from './ChatGptUsageCard.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { formatBytes } from '@/shared/domain/entities'
import { Button, Icon, IconButton, Select, TextField, Switch, Segmented } from '@/shared/ui'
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
  <div style="position: absolute; inset: 0; z-index: calc(var(--z-dialog) - 1); background: var(--scrim)" @click="ui.popover = null" />
  <div role="dialog" aria-label="Settings" class="mi-dialog mi-settings mi-settings-lg mi-settings-nav">
    <DialogHeader title="Settings" icon="settings" @close="ui.popover = null" />
    <div class="mi-setframe">
    <nav class="mi-setnav" aria-label="Settings groups">
      <button v-for="t in TABS" :key="t.key" type="button" :aria-current="tab === t.key ? 'page' : undefined" @click="tab = t.key"><Icon :name="t.icon" />{{ t.label }}</button>
    </nav>
    <div class="mi-setbody">
      <SettingRow v-show="tab === 'appearance'" style="min-height: var(--ctl-h)"><span style="font-weight: var(--fw-medium)">Theme</span>
        <Switch :model-value="layout.theme === 'dark'" label="Theme" :title="layout.theme === 'dark' ? 'Back to light mode' : 'Turn on dark mode'" :icon="layout.theme === 'dark' ? 'moon' : 'sun'" @update:model-value="layout.toggleTheme()" />
      </SettingRow>
      <SettingRow v-show="tab === 'appearance'" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: var(--fw-medium)">Text size</span><span class="mi-muted" style="line-height: var(--lh-snug)">Scales the text of the whole interface; the layout keeps its size.</span></div>
        <Segmented v-model="layout.textSize" label="Text size" :options="TEXT_SIZES.map((t) => ({ value: t.key, label: t.label }))" style="justify-content: flex-end" />
      </SettingRow>
      <SettingRow v-show="tab === 'appearance'" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: var(--fw-medium)">Reduce animations</span><span class="mi-muted" style="line-height: var(--lh-snug)">Turns off decorative movement; messages, goals and logs stay, without transitions.</span></div>
        <Switch :model-value="layout.reduceMotion" label="Reduce animations" @update:model-value="layout.toggleReduceMotion()" />
      </SettingRow>

      <Notice v-if="s.error.value" role="alert" rounded>{{ s.error.value }}</Notice>
      <p v-if="s.notice.value" class="mi-notebox" role="status">{{ s.notice.value }}</p>

      <section v-show="tab === 'history'" class="mi-setsec">
        <SettingRow style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-horizon" style="font-weight: var(--fw-medium)">History horizon</label><div class="mi-muted" style="line-height: var(--lh-snug); max-width: 380px">Older cycles are pruned: logs, messages, the Reasoning trace and finished entities. Live entities are never pruned.</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField id="mi-horizon" v-model="s.retention.value" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" :invalid="s.retentionInvalid.value" style="width: 84px" /><span class="mi-muted">cycles</span></span>
        </SettingRow>
        <SettingRow style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-budget" style="font-weight: var(--fw-medium)">Memory budget</label><div class="mi-muted" style="line-height: var(--lh-snug); max-width: 380px">{{ formatBytes(s.budgetBytes.value || 0) }} for the history of all agents; default 10% of the heap.</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField id="mi-budget" v-model="s.budgetMib.value" type="number" min="1" :invalid="s.budgetInvalid.value" style="width: 84px" /><span class="mi-muted">MiB</span></span>
        </SettingRow>
        <div v-if="liveOld.length" role="status" class="mi-warnbox" style="border: 1px solid var(--warn); border-radius: var(--r-md); line-height: var(--lh-snug)">
          <span>Live entities older than the horizon:</span>
          <div v-for="l in liveOld" :key="l.agent">{{ l.agent }}: {{ l.count }}<span v-if="l.oldest"> (oldest {{ l.oldest.type }} since cycle {{ l.oldest.sinceCycle }})</span></div>
        </div>
        <div v-if="s.confirmSave.value" class="mi-dangerbox">
          <span><b>This cannot be undone.</b> Lowering the horizon or the budget deletes history.</span>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="primary" @click="s.save(true)">Save and prune</Button><Button @click="s.confirmSave.value = false">Cancel</Button></div>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--sp-12)">
          <span class="mi-muted" style="line-height: var(--lh-snug)">Whichever limit comes first applies.</span>
          <span style="display: flex; gap: var(--sp-4); flex-shrink: 0">
          <Button variant="primary" :disabled="!s.dirty.value || s.retentionInvalid.value || s.budgetInvalid.value" @click="s.save()">Save</Button>
          <Button v-if="s.settings.value && s.settings.value.retentionCycles !== DEFAULT_RETENTION" @click="s.retention.value = DEFAULT_RETENTION">Restore default ({{ DEFAULT_RETENTION }})</Button>
          </span>
        </div>
      </section>

      <section v-if="s.settings.value" v-show="tab === 'agents'" class="mi-setsec">
        <strong style="font-weight: var(--fw-medium)">Retention per agent</strong>
        <div v-for="a in s.settings.value.agents" :key="a.agent" style="display: flex; flex-direction: column; gap: var(--sp-2)">
          <SettingRow><span style="color: var(--text-muted)">{{ a.agent }}<Count v-if="a.overridden" style="margin-left: var(--sp-4)">override</Count></span>
            <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField v-model="s.overrides.value[a.agent]" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" :aria-label="`Retention of ${a.agent}`" style="width: 88px" /><Button @click="s.saveOverride(a.agent)">Apply</Button><IconButton v-if="a.overridden" icon="close" label="Back to the default" muted @click="s.resetOverride(a.agent)" /></span>
          </SettingRow>
          <div v-if="s.windowWarning(a.agent, a.retentionCycles)" class="mi-muted" style="color: var(--warn); line-height: var(--lh-snug)">{{ s.windowWarning(a.agent, a.retentionCycles) }}</div>
        </div>
      </section>

      <section v-show="tab === 'chatgpt'" class="mi-setsec">
        <template v-if="ai.chatgpt?.connected">
          <SettingRow><span style="font-weight: var(--fw-medium)">Account</span><span class="mi-muted">{{ ai.chatgpt.email ?? 'ChatGPT account' }}</span></SettingRow>
          <Notice v-if="!ai.chatgpt.planUsage" role="alert" rounded>This sign-in did not grant the use of the ChatGPT plan.</Notice>
          <SettingRow><span style="font-weight: var(--fw-medium)">Default model</span>
            <Select v-model="ai.model" :options="ai.models.map((m) => ({ value: m.name, label: m.label ?? m.name }))" width="180px" label="Default model" />
          </SettingRow>
          <Notice v-if="ai.modelsError" role="alert" rounded>Could not list the models: {{ ai.modelsError }}</Notice>
          <div v-else-if="!ai.models.length" class="mi-muted">No models listed.</div>
          <div v-else class="mi-muted">Context window: {{ ai.contextWindow.toLocaleString() }} tokens{{ ai.contextWindowEstimated ? ' (estimated)' : '' }}.</div>
          <ChatGptUsageCard />
          <div style="display: flex; justify-content: flex-end"><Button @click="ai.disconnectChatGpt()">Disconnect</Button></div>
        </template>
        <template v-else>
          <div class="mi-muted" style="line-height: var(--lh-snug)">Sign in to use the plan of your own ChatGPT account in the AI features of the Mind Inspector. Limits are shared with ChatGPT; see ChatGPT Settings → Usage.</div>
          <Notice v-if="ai.chatgpt && !ai.chatgpt.storageAvailable" role="alert" rounded>This machine cannot protect the credentials, so sign-in is disabled.</Notice>
          <div style="display: flex; align-items: center; gap: var(--sp-4)">
            <Button variant="primary" :loading="ai.waiting ? true : undefined" :disabled="!!ai.chatgpt && !ai.chatgpt.storageAvailable" @click="connect()">{{ ai.waiting ? 'Waiting for the browser…' : 'Continue with ChatGPT' }}</Button>
            <template v-if="ai.waiting">
              <Button @click="connect()">Open the sign-in page again</Button>
              <Button @click="cancelSignIn()">Cancel</Button>
            </template>
          </div>
          <div v-if="manualUrl" class="mi-muted">The browser did not open. <a :href="manualUrl" target="_blank" rel="noopener noreferrer">Open the sign-in page</a></div>
        </template>
        <Notice v-if="ai.chatgptError" role="alert" rounded>{{ ai.chatgptError }}</Notice>
      </section>
      <section v-show="tab === 'prune'" class="mi-setsec">
        <strong style="font-weight: var(--fw-medium)">Manual prune</strong>
        <div class="mi-muted" style="line-height: var(--lh-snug)">Deletes history older than the chosen cycle. It cannot be undone, and the agent applies it at the end of its next cycle.</div>
        <div v-if="s.pruneNoop.value" class="mi-muted">That cycle is below the current horizon: nothing to prune.</div>
        <div style="display: flex; align-items: center; justify-content: flex-end; gap: var(--sp-4)">
          <Select v-model="s.pruneTarget.value" :options="targets" width="120px" label="Prune target" />
          <TextField v-model="s.pruneUntil.value" type="number" min="0" placeholder="from cycle" style="width: 96px" aria-label="Keep from cycle" />
          <Button variant="danger" :disabled="s.pruneInvalid.value || s.pruneNoop.value" @click="s.confirmPrune.value = true">Prune…</Button>
        </div>
        <div v-if="s.confirmPrune.value" class="mi-dangerbox">
          <span><b>This cannot be undone.</b> Deleted:</span>
          <ul style="margin: 0; padding-left: var(--sp-16)"><li v-for="r in s.pruneRanges.value" :key="r.agent">{{ r.agent }}: cycles {{ r.from }} to {{ r.until - 1 }} ({{ r.count }})</li></ul>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="danger" @click="s.pruneNow()">Confirm prune</Button><Button @click="s.confirmPrune.value = false">Cancel</Button></div>
        </div>
        <div v-for="r in s.pruneStatus.value" :key="r.agent" role="status" style="display: flex; align-items: center; gap: var(--sp-8)">{{ r.agent }} up to {{ r.until }}<Count>{{ r.applied ? 'applied' : 'requested' }}</Count></div>
        <div v-if="s.pruneRequested.value && !s.pruneRequested.value.length" class="mi-muted">No request made: the agents have no closed cycle yet.</div>
      </section>


      <div v-show="tab === 'about'" class="mi-about">
      <div class="mi-setsec" style="color: var(--text-muted); font-size: var(--fs-small)">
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
