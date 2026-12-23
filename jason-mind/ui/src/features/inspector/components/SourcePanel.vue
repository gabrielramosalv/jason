<script setup lang="ts">
import { enumLabel } from '@/shared/i18n'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import EntityChip from '@/shared/components/EntityChip.vue'
import { numericId } from '@/shared/domain/ids'
import { planText } from '@/features/reasoning/domain/plan-text'
import { Icon, IconButton } from '@/shared/ui'
import { useInspectorStore } from '@/stores/inspector.store'
import { useLayoutStore } from '@/stores/layout.store'
import { useSearchStore } from '@/stores/search.store'
import { useSessionStore } from '@/stores/session.store'
import { useWatchpointsStore } from '@/stores/watchpoints.store'
import { useUiStore } from '@/stores/ui.store'
import { useProgram } from '../composables/useProgram'
import { intentionCategory } from '../domain/intention-category'
import { TOKEN_COLOR, tokenizeLines } from '../domain/asl-tokens'
import type { IconName } from '@/shared/ui'

/** Painel Source code: barra de intenções em execução, o código com a linha executada e o painel de variáveis. */
const inspector = useInspectorStore()
const layout = useLayoutStore()
const search = useSearchStore()
const session = useSessionStore()
const watchpoints = useWatchpointsStore()
const ui = useUiStore()
const { files, plans } = useProgram()

const activeFile = ref<string | null>(null)
const editor = ref<HTMLElement | null>(null)

const intentions = computed(() => inspector.state?.intentions ?? [])


/** A intenção em foco: a que o usuário escolheu ou a que executou no ciclo (o topo da pilha dela é o destaque). */
const focused = computed(() => intentions.value.find((i) => i.id === inspector.selectedIntentionId) ?? intentions.value.find((i) => i.executedInCycle) ?? intentions.value[0] ?? null)

/** Os intended means de todas as intenções, um por nível da pilha. */
const goals = computed(() => intentions.value.flatMap((i) => i.levels.map((level) => ({ level, intention: i }))))
/** O intended means em foco: o escolhido ou, sem escolha, o do topo da pilha da intenção em foco. */
const focusedGoal = computed(() => goals.value.find((g) => g.level.intendedMeansId === inspector.selectedIntendedMeansId) ?? (focused.value?.levels.length ? goals.value.find((g) => g.level.intendedMeansId === focused.value!.levels[focused.value!.levels.length - 1]!.intendedMeansId) : undefined) ?? goals.value[0])

const resolve = (lv: (typeof goals.value)[number]['level']) => {
  const im = inspector.state?.intendedMeans?.find((m) => m.id === lv.intendedMeansId)
  const plan = im ? plans.value.find((p) => p.id === im.planId) : undefined
  return { level: lv, im, plan }
}
/** Por intended means, só o do foco aparece no código e nas variáveis; por intenção, a pilha inteira dela. */
const levels = computed(() => {
  if (inspector.sourceMode === 'intendedMeans') return focusedGoal.value ? [resolve(focusedGoal.value.level)] : []
  const f = focused.value
  return f ? f.levels.map(resolve) : []
})

const top = computed(() => levels.value[levels.value.length - 1])
const highlight = computed(() => {
  const t = top.value
  if (!t?.im || !t.plan) return null
  const deed = t.im.currentDeed != null ? t.plan.body[t.im.currentDeed] : null
  return { path: t.plan.source.path, line: deed?.line ?? t.plan.source.line, bindings: t.im.bindings }
})

const current = computed(() => files.value.find((f) => f.path === activeFile.value) ?? files.value.find((f) => f.content.trim()) ?? files.value[0] ?? null)
const lines = computed(() => (current.value ? current.value.content.split(/\r?\n/) : []))
/** O arquivo colorido de uma vez: o comentário de bloco atravessa linhas. */
const highlighted = computed(() => tokenizeLines(lines.value))
const shownFiles = computed(() => files.value.filter((f) => f.content.trim()))

const deedsByLine = computed(() => {
  const map = new Map<number, { plan: string; index: number; content: string }[]>()
  for (const plan of plans.value) {
    if (plan.source.path !== (current.value?.path ?? '')) continue
    plan.body.forEach((deed, index) => map.set(deed.line, [...(map.get(deed.line) ?? []), { plan: plan.id, index, content: deed.content }]))
  }
  return map
})

watch(() => highlight.value?.path, (path) => {
  if (path && files.value.some((f) => f.path === path)) activeFile.value = path
})
watch(() => [highlight.value?.line, current.value?.path], async () => {
  await nextTick()
  const line = editor.value?.querySelector<HTMLElement>('[data-cur="true"]')
  if (!line || !editor.value) return
  const box = editor.value.getBoundingClientRect()
  const at = line.getBoundingClientRect()
  if (at.top < box.top + at.height || at.bottom > box.bottom - at.height) line.scrollIntoView({ block: 'center' })
})

const focus = computed(() => (inspector.sourceFocus?.agent === session.selectedAgent ? inspector.sourceFocus : null))
let focusHandled = 0
watch([focus, files], async () => {
  const f = focus.value
  if (!f || f.nonce === focusHandled || !files.value.length) return
  if (f.path && !files.value.some((x) => x.path === f.path)) return
  focusHandled = f.nonce
  if (f.path) activeFile.value = f.path
  await nextTick()
  if (f.from != null) editor.value?.querySelector<HTMLElement>(`[data-ln="${f.from}"]`)?.scrollIntoView({ block: 'center' })
})
watch(() => session.selectedAgent, (agent) => {
  if (inspector.sourceFocus && inspector.sourceFocus.agent !== agent) inspector.sourceFocus = null
})
const inFocus = (n: number) => !!focus.value && focus.value.from != null && n >= focus.value.from && n <= (focus.value.to ?? focus.value.from) && (focus.value.path ?? current.value?.path) === current.value?.path
const isCurrent = (n: number) => highlight.value?.line === n && highlight.value?.path === current.value?.path
const ghost = computed(() => (highlight.value?.bindings.length ? '// ' + highlight.value.bindings.slice(0, 6).map((b) => `${b.name} = ${b.value}`).join(', ') : ''))

const categoryIcon: Record<string, IconName> = { executing: 'cat-executing', environment: 'cat-environment', waiting: 'cat-waiting', queue: 'cat-queue', suspended: 'cat-suspended' }

/** O menu de uma linha com deed: primeiro as duas ações; a busca com mais de uma deed pede qual delas. */
const menu = ref<{ line: number; step: 'actions' | 'deeds' } | null>(null)
function openMenu(line: number) {
  menu.value = menu.value?.line === line ? null : { line, step: 'actions' }
}
function searchLine(line: number) {
  const items = deedsByLine.value.get(line) ?? []
  const [first] = items
  if (items.length === 1 && first) {
    menu.value = null
    ui.searchOpen = true
    void search.runDeed(first.plan, first.index, first.content)
  } else menu.value = { line, step: 'deeds' }
}
function watchLine(line: number) {
  menu.value = null
  toggleWatch(line)
}
function pick(item: { plan: string; index: number; content: string }) {
  menu.value = null
  ui.searchOpen = true
  void search.runDeed(item.plan, item.index, item.content)
}
/** Esc e o clique fora fecham o menu. */
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') menu.value = null
}
function onPointer(e: PointerEvent) {
  if (!(e.target as Element | null)?.closest('.mi-pop, .mi-linebtn')) menu.value = null
}
watch(menu, (open) => {
  if (open) {
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer, true)
  } else {
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('pointerdown', onPointer, true)
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('pointerdown', onPointer, true)
})

/** A linha marcada como ponto de observação do agente aberto (D-174). */
const watched = (line: number) => !!session.selectedAgent && !!current.value && watchpoints.has(session.selectedAgent, current.value.path, line)
function toggleWatch(line: number) {
  const agent = session.selectedAgent
  const file = current.value
  if (!agent || !file) return
  watchpoints.toggle(agent, file.path, line, deedsByLine.value.get(line) ?? [])
}

/** Há valores a mostrar no ciclo ou objetivo em foco. */
const hasBindings = computed(() => levels.value.some((l) => l.im?.bindings.length))
/** Automático: aberto só com valores; uma escolha manual vale dali em diante. */
const varsOpen = computed(() => layout.varsChoice ?? hasBindings.value)

function startVarsResize(e: PointerEvent) {
  let last = e.clientX
  const move = (ev: PointerEvent) => {
    layout.varsWidth = Math.min(420, Math.max(140, layout.varsWidth - (ev.clientX - last)))
    last = ev.clientX
  }
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
</script>

<template>
  <div v-if="shownFiles.length > 1" class="mi-filetabs">
    <button v-for="f in shownFiles" :key="f.path" type="button" class="mi-tabbtn" :aria-selected="f.path === current?.path" :style="{ background: f.path === current?.path ? 'var(--sel-bg)' : 'transparent', fontSize: 'var(--fs-small)' }" @click="activeFile = f.path">{{ f.path || '(dynamic)' }}</button>
  </div>
  <div v-if="intentions.length" class="mi-runbar">
    <div v-if="inspector.sourceMode === 'intendedMeans'" class="mi-runbar-in">
      <button v-for="g in goals" :key="g.level.intendedMeansId" type="button" class="mi-bchip" :title="g.level.trigger" :aria-pressed="g.level.intendedMeansId === focusedGoal?.level.intendedMeansId" :style="{ flexShrink: 0, cursor: 'pointer', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', color: 'var(--pink)', background: 'var(--pink-tint)' }" @click="inspector.selectIntendedMeans(g.level.intendedMeansId)">
        <Icon name="chip-intended-means" /><span>{{ g.level.trigger }}</span>
        <span class="mi-pill" style="background: var(--ov-08); color: var(--pink)">#{{ numericId(g.level.intendedMeansId) }}</span>
      </button>
    </div>
    <div v-else class="mi-runbar-in">
      <button v-for="i in intentions" :key="i.id" type="button" class="mi-bchip" :title="enumLabel(i.state)" :aria-pressed="i.id === inspector.selectedIntentionId" :style="{ flexShrink: 0, cursor: 'pointer', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)', color: 'var(--violet)', background: 'var(--violet-tint)' }" @click="inspector.selectIntention(i.id)">
        <Icon name="chip-intention" /><span>{{ $t('inspector.intention') }}</span>
        <span class="mi-pill" style="background: var(--ov-08); color: var(--violet)">#{{ numericId(i.id) }}</span>
        <span style="display: inline-flex" :title="intentionCategory(i)"><Icon :name="categoryIcon[intentionCategory(i)]!" /></span>
      </button>
    </div>
  </div>
  <div style="flex: 1 1 auto; min-height: 0; display: flex; gap: 0; padding: 0 var(--sp-4) var(--sp-4); position: relative">
    <div ref="editor" class="mi-editor">
      <p v-if="!current" class="mi-empty">{{ $t('inspector.noSource') }}</p>
      <div v-for="(text, i) in lines" :key="i" class="mi-eline" :data-ln="i + 1" :data-cur="isCurrent(i + 1)" :data-focus="inFocus(i + 1)" :style="isCurrent(i + 1) ? { background: 'var(--violet-tint)', boxShadow: 'inset 3px 0 0 var(--violet)' } : inFocus(i + 1) ? { background: 'var(--blue-tint-faint)', boxShadow: 'inset 3px 0 0 var(--blue)' } : undefined">
        <button v-if="deedsByLine.has(i + 1)" type="button" class="mi-egut mi-linebtn" :class="{ 'mi-watching': watched(i + 1), 'mi-linebtn-open': menu?.line === i + 1 }" :title="watched(i + 1) ? $t('inspector.watching') : $t('inspector.lineOptions')" :aria-label="$t('inspector.lineOptions')" aria-haspopup="menu" :aria-expanded="menu?.line === i + 1" @click="openMenu(i + 1)"><Icon :name="watched(i + 1) ? 'eye' : 'more'" :size="11" /></button>
        <span v-else class="mi-egut" />
        <span class="mi-enum" :style="{ color: isCurrent(i + 1) ? 'var(--violet)' : 'var(--text-muted)' }">{{ i + 1 }}</span>
        <span class="mi-ecode"><span v-for="(tk, k) in highlighted[i] ?? []" :key="k" :style="{ color: TOKEN_COLOR[tk.kind] }">{{ tk.text }}</span></span>
        <span v-if="isCurrent(i + 1) && ghost" class="mi-ghost">{{ ghost }}</span>
        <ul v-if="menu && menu.line === i + 1 && menu.step === 'actions'" class="mi-pop" role="menu" style="top: 22px; left: 30px; list-style: none; margin: 0">
          <li><button type="button" class="mi-row mi-lineopt" role="menuitem" @click="searchLine(i + 1)"><Icon name="search-small" :size="12" />{{ $t('inspector.searchLine') }}</button></li>
          <li><button type="button" class="mi-row mi-lineopt" role="menuitem" @click="watchLine(i + 1)"><Icon :name="watched(i + 1) ? 'eye-off' : 'eye'" :size="12" />{{ watched(i + 1) ? $t('inspector.stopWatching') : $t('inspector.watchLine') }}</button></li>
        </ul>
        <ul v-else-if="menu && menu.line === i + 1 && menu.step === 'deeds'" class="mi-pop" role="menu" style="top: 22px; left: 30px; list-style: none; margin: 0">
          <li v-for="item in deedsByLine.get(i + 1) ?? []" :key="`${item.plan}-${item.index}`"><button type="button" class="mi-row mi-lineopt" role="menuitem" style="font-family: 'JetBrains Mono', monospace; font-size: var(--fs-small)" @click="pick(item)">{{ item.content }}</button></li>
        </ul>
      </div>
    </div>
    <template v-if="varsOpen">
      <div class="mi-resizer mi-vres" role="separator" aria-orientation="vertical" :aria-label="$t('inspector.resizeVars')" @pointerdown.prevent="startVarsResize" />
      <div class="mi-vars" :style="{ flex: `0 0 ${layout.varsWidth}px` }">
        <div class="mi-vhead" style="display: flex; align-items: center; justify-content: space-between; gap: var(--sp-4); padding: 0 var(--sp-4) 0 var(--sp-12); margin-bottom: var(--sp-8)">
          <span style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="variables" />{{ $t('inspector.variables') }}</span>
          <IconButton icon="hide" :label="$t('inspector.minimizeVars')" muted @click="layout.varsChoice = false" />
        </div>
        <template v-for="(lv, n) in levels" :key="lv.level.intendedMeansId">
          <div v-if="lv.im?.bindings.length" class="mi-vgroup"><EntityChip type="plan" :id="lv.plan?.id ?? lv.level.intendedMeansId" :label="lv.plan ? planText(lv.plan) : lv.level.trigger" icon /></div>
          <div v-for="b in lv.im?.bindings ?? []" :key="`${n}-${b.name}`" class="mi-vrow"><span class="mi-vk">{{ b.name }}</span><span class="mi-vv">{{ b.value }}</span></div>
        </template>
        <p v-if="!levels.some((l) => l.im?.bindings.length)" class="mi-empty">{{ $t('inspector.noVars') }}</p>
      </div>
    </template>
    <div v-else style="position: absolute; z-index: var(--z-raised); top: 6px; right: 10px; display: inline-flex; padding: var(--sp-2); background: var(--bg-card); border: 1px solid var(--bd); border-radius: var(--r-lg)">
      <IconButton icon="variables-show" :label="$t('inspector.showVars')" muted @click="layout.varsChoice = true" />
    </div>
  </div>
</template>
