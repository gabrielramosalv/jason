<script setup lang="ts">
import SettingRow from '@/shared/components/SettingRow.vue'
import DialogHeader from '@/shared/components/DialogHeader.vue'
import Notice from '@/shared/components/Notice.vue'
import Count from '@/shared/components/Count.vue'
import LanguageSelect from '@/shared/components/LanguageSelect.vue'
import ChatGptUsageCard from './ChatGptUsageCard.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { formatBytes } from '@/shared/domain/entities'
import { formatNumber, t } from '@/shared/i18n'
import type { MessageKey } from '@/shared/i18n'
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
const TABS: { key: Tab; label: MessageKey; icon: IconName }[] = [
  { key: 'appearance', label: 'settings.tab.appearance', icon: 'sun' },
  { key: 'chatgpt', label: 'settings.tab.chatgpt', icon: 'chat' },
  { key: 'history', label: 'settings.tab.history', icon: 'cycle' },
  { key: 'agents', label: 'settings.tab.agents', icon: 'agents' },
  { key: 'prune', label: 'settings.tab.prune', icon: 'trash' },
  { key: 'about', label: 'settings.tab.about', icon: 'info' },
]
const tab = ref<Tab>(TABS.some((t) => t.key === ui.settingsTab) ? (ui.settingsTab as Tab) : 'appearance')
ui.settingsTab = null

const targets = computed(() => [{ value: '*', label: t('settings.allAgents') }, ...agents.value.map((a) => ({ value: a.name, label: a.name }))])
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') ui.popover = null
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const liveOld = computed(() => (s.settings.value?.liveBeyondHorizon ?? []).filter((l) => l.count > 0))
</script>

<template>
  <div style="position: absolute; inset: 0; z-index: calc(var(--z-dialog) - 1); background: var(--scrim)" @click="ui.popover = null" />
  <div role="dialog" :aria-label="$t('settings.title')" class="mi-dialog mi-settings mi-settings-lg mi-settings-nav">
    <DialogHeader :title="$t('settings.title')" icon="settings" @close="ui.popover = null" />
    <div class="mi-setframe">
    <nav class="mi-setnav" :aria-label="$t('settings.groups')">
      <button v-for="t in TABS" :key="t.key" type="button" :aria-current="tab === t.key ? 'page' : undefined" @click="tab = t.key"><Icon :name="t.icon" />{{ $t(t.label) }}</button>
    </nav>
    <div class="mi-setbody">
      <SettingRow v-show="tab === 'appearance'" style="min-height: var(--ctl-h)"><span style="font-weight: var(--fw-medium)">{{ $t('settings.theme') }}</span>
        <Switch :model-value="layout.theme === 'dark'" :label="$t('settings.theme')" :title="layout.theme === 'dark' ? $t('settings.theme.toLight') : $t('settings.theme.toDark')" :icon="layout.theme === 'dark' ? 'moon' : 'sun'" @update:model-value="layout.toggleTheme()" />
      </SettingRow>
      <SettingRow v-show="tab === 'appearance'" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: var(--fw-medium)">{{ $t('settings.language') }}</span><span class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.language.hint') }}</span></div>
        <LanguageSelect />
      </SettingRow>
      <SettingRow v-show="tab === 'appearance'" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: var(--fw-medium)">{{ $t('settings.textSize') }}</span><span class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.textSize.hint') }}</span></div>
        <Segmented v-model="layout.textSize" :label="$t('settings.textSize')" :options="TEXT_SIZES.map((size) => ({ value: size.key, label: $t(size.label) }))" style="justify-content: flex-end" />
      </SettingRow>
      <SettingRow v-show="tab === 'appearance'" style="align-items: flex-start; gap: var(--sp-16)">
        <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><span style="font-weight: var(--fw-medium)">{{ $t('settings.motion') }}</span><span class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.motion.hint') }}</span></div>
        <Switch :model-value="layout.reduceMotion" :label="$t('settings.motion')" @update:model-value="layout.toggleReduceMotion()" />
      </SettingRow>

      <Notice v-if="s.error.value" role="alert" rounded>{{ s.error.value }}</Notice>
      <p v-if="s.notice.value" class="mi-notebox" role="status">{{ s.notice.value }}</p>

      <section v-show="tab === 'history'" class="mi-setsec">
        <SettingRow style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-horizon" style="font-weight: var(--fw-medium)">{{ $t('settings.horizon') }}</label><div class="mi-muted" style="line-height: var(--lh-snug); max-width: 380px">{{ $t('settings.horizon.hint') }}</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField id="mi-horizon" v-model="s.retention.value" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" :invalid="s.retentionInvalid.value" style="width: 84px" /><span class="mi-muted">{{ $t('common.cycles') }}</span></span>
        </SettingRow>
        <SettingRow style="align-items: flex-start; gap: var(--sp-16)">
          <div style="display: flex; flex-direction: column; gap: var(--sp-8); min-width: 0"><label for="mi-budget" style="font-weight: var(--fw-medium)">{{ $t('settings.budget') }}</label><div class="mi-muted" style="line-height: var(--lh-snug); max-width: 380px">{{ $t('settings.budget.hint', { size: formatBytes(s.budgetBytes.value || 0) }) }}</div></div>
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField id="mi-budget" v-model="s.budgetMib.value" type="number" min="1" :invalid="s.budgetInvalid.value" style="width: 84px" /><span class="mi-muted">MiB</span></span>
        </SettingRow>
        <div v-if="liveOld.length" role="status" class="mi-warnbox" style="border: 1px solid var(--warn); border-radius: var(--r-md); line-height: var(--lh-snug)">
          <span>{{ $t('settings.liveOld') }}</span>
          <div v-for="l in liveOld" :key="l.agent">{{ l.agent }}: {{ l.count }}<span v-if="l.oldest">{{ $t('settings.liveOld.oldest', { type: l.oldest.type, cycle: l.oldest.sinceCycle }) }}</span></div>
        </div>
        <div v-if="s.confirmSave.value" class="mi-dangerbox">
          <span><b>{{ $t('settings.irreversible') }}</b>{{ $t('settings.confirmSave') }}</span>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="primary" @click="s.save(true)">{{ $t('settings.savePrune') }}</Button><Button @click="s.confirmSave.value = false">{{ $t('common.cancel') }}</Button></div>
        </div>
        <div style="display: flex; align-items: center; justify-content: space-between; gap: var(--sp-12)">
          <span class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.limits') }}</span>
          <span style="display: flex; gap: var(--sp-4); flex-shrink: 0">
          <Button variant="primary" :disabled="!s.dirty.value || s.retentionInvalid.value || s.budgetInvalid.value" @click="s.save()">{{ $t('common.save') }}</Button>
          <Button v-if="s.settings.value && s.settings.value.retentionCycles !== DEFAULT_RETENTION" @click="s.retention.value = DEFAULT_RETENTION">{{ $t('settings.restore', { value: formatNumber(DEFAULT_RETENTION) }) }}</Button>
          </span>
        </div>
      </section>

      <section v-if="s.settings.value" v-show="tab === 'agents'" class="mi-setsec">
        <strong style="font-weight: var(--fw-medium)">{{ $t('settings.retentionPerAgent') }}</strong>
        <div v-for="a in s.settings.value.agents" :key="a.agent" style="display: flex; flex-direction: column; gap: var(--sp-2)">
          <SettingRow><span style="color: var(--text-muted)">{{ a.agent }}<Count v-if="a.overridden" style="margin-left: var(--sp-4)">{{ $t('settings.override') }}</Count></span>
            <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><TextField v-model="s.overrides.value[a.agent]" type="number" :min="MIN_RETENTION" :max="MAX_RETENTION" :aria-label="$t('settings.retentionOf', { agent: a.agent })" style="width: 88px" /><Button @click="s.saveOverride(a.agent)">{{ $t('common.apply') }}</Button><IconButton v-if="a.overridden" icon="close" :label="$t('settings.backToDefault')" muted @click="s.resetOverride(a.agent)" /></span>
          </SettingRow>
          <div v-if="s.windowWarning(a.agent, a.retentionCycles)" class="mi-muted" style="color: var(--warn); line-height: var(--lh-snug)">{{ s.windowWarning(a.agent, a.retentionCycles) }}</div>
        </div>
      </section>

      <section v-show="tab === 'chatgpt'" class="mi-setsec">
        <template v-if="ai.chatgpt?.connected">
          <SettingRow><span style="font-weight: var(--fw-medium)">{{ $t('settings.account') }}</span><span class="mi-muted">{{ ai.chatgpt.email ?? $t('settings.accountFallback') }}</span></SettingRow>
          <Notice v-if="!ai.chatgpt.planUsage" role="alert" rounded>{{ $t('settings.noPlan') }}</Notice>
          <SettingRow><span style="font-weight: var(--fw-medium)">{{ $t('settings.defaultModel') }}</span>
            <Select v-model="ai.model" :options="ai.models.map((m) => ({ value: m.name, label: m.label ?? m.name }))" width="180px" :label="$t('settings.defaultModel')" />
          </SettingRow>
          <Notice v-if="ai.modelsError" role="alert" rounded>{{ $t('settings.modelsError', { error: ai.modelsError }) }}</Notice>
          <div v-else-if="!ai.models.length" class="mi-muted">{{ $t('common.noModels') }}</div>
          <div v-else class="mi-muted">{{ $t('settings.context', { tokens: formatNumber(ai.contextWindow), estimated: ai.contextWindowEstimated ? $t('settings.estimated') : '' }) }}</div>
          <ChatGptUsageCard />
          <div style="display: flex; justify-content: flex-end"><Button @click="ai.disconnectChatGpt()">{{ $t('settings.disconnect') }}</Button></div>
        </template>
        <template v-else>
          <div class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.signInHint') }}</div>
          <Notice v-if="ai.chatgpt && !ai.chatgpt.storageAvailable" role="alert" rounded>{{ $t('settings.noStorage') }}</Notice>
          <div style="display: flex; align-items: center; gap: var(--sp-4)">
            <Button variant="primary" :loading="ai.waiting ? true : undefined" :disabled="!!ai.chatgpt && !ai.chatgpt.storageAvailable" @click="connect()">{{ ai.waiting ? $t('settings.waiting') : $t('settings.continueChatGpt') }}</Button>
            <template v-if="ai.waiting">
              <Button @click="connect()">{{ $t('settings.reopenSignIn') }}</Button>
              <Button @click="cancelSignIn()">{{ $t('common.cancel') }}</Button>
            </template>
          </div>
          <div v-if="manualUrl" class="mi-muted">{{ $t('settings.browserFailed') }} <a :href="manualUrl" target="_blank" rel="noopener noreferrer">{{ $t('settings.openSignIn') }}</a></div>
        </template>
        <Notice v-if="ai.chatgptError" role="alert" rounded>{{ ai.chatgptError }}</Notice>
      </section>
      <section v-show="tab === 'prune'" class="mi-setsec">
        <strong style="font-weight: var(--fw-medium)">{{ $t('settings.manualPrune') }}</strong>
        <div class="mi-muted" style="line-height: var(--lh-snug)">{{ $t('settings.manualPrune.hint') }}</div>
        <div v-if="s.pruneNoop.value" class="mi-muted">{{ $t('settings.pruneNoop') }}</div>
        <div style="display: flex; align-items: center; justify-content: flex-end; gap: var(--sp-4)">
          <Select v-model="s.pruneTarget.value" :options="targets" width="calc(168px * var(--font-scale, 1))" :label="$t('settings.pruneTarget')" />
          <TextField v-model="s.pruneUntil.value" type="number" min="0" :placeholder="$t('settings.fromCycle')" style="width: calc(144px * var(--font-scale, 1))" :aria-label="$t('settings.keepFromCycle')" />
          <Button variant="danger" :disabled="s.pruneInvalid.value || s.pruneNoop.value" @click="s.confirmPrune.value = true">{{ $t('settings.prune') }}</Button>
        </div>
        <div v-if="s.confirmPrune.value" class="mi-dangerbox">
          <span><b>{{ $t('settings.irreversible') }}</b>{{ $t('settings.deleted') }}</span>
          <ul style="margin: 0; padding-left: var(--sp-16)"><li v-for="r in s.pruneRanges.value" :key="r.agent">{{ $t('settings.pruneRange', { agent: r.agent, from: r.from, to: r.until - 1, count: r.count }) }}</li></ul>
          <div style="display: flex; justify-content: flex-end; gap: var(--sp-4)"><Button variant="danger" @click="s.pruneNow()">{{ $t('settings.confirmPrune') }}</Button><Button @click="s.confirmPrune.value = false">{{ $t('common.cancel') }}</Button></div>
        </div>
        <div v-for="r in s.pruneStatus.value" :key="r.agent" role="status" style="display: flex; align-items: center; gap: var(--sp-8)">{{ $t('settings.upTo', { agent: r.agent, until: r.until }) }}<Count>{{ r.applied ? $t('settings.applied') : $t('settings.requested') }}</Count></div>
        <div v-if="s.pruneRequested.value && !s.pruneRequested.value.length" class="mi-muted">{{ $t('settings.noRequest') }}</div>
      </section>


      <div v-show="tab === 'about'" class="mi-about">
      <div class="mi-setsec" style="color: var(--text-muted); font-size: var(--fs-small)">
        <div style="display: flex; justify-content: space-between"><span>Mind API</span><span>{{ session.mas?.versions.mind ?? '' }}</span></div>
        <div style="display: flex; justify-content: space-between"><span>Mind UI</span><span>{{ uiVersion }}</span></div>
        <div style="display: flex; justify-content: space-between"><span>Jason</span><span>{{ session.mas?.versions.jason ?? '' }}</span></div>
      </div>
      <p class="mi-credit">{{ $t('settings.credit') }} <a href="https://github.com/gabrielramosalv" target="_blank" rel="noopener noreferrer">Gabriel Lima</a><br>{{ $t('settings.creditBuilt') }} <a href="https://jason-lang.github.io/" target="_blank" rel="noopener noreferrer">Jason</a>, {{ $t('settings.creditBy') }}</p>
      </div>
    </div>
    </div>
  </div>
</template>
