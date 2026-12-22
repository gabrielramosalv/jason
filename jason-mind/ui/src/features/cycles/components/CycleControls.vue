<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { Icon } from '@/shared/ui'
import { useSearchStore } from '@/stores/search.store'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import { cyclesService } from '../services/cycles.service'

/** Controles de ciclo no centro da barra: primeiro, anterior, próximo, último (ao vivo) e o número do ciclo. */
const session = useSessionStore()
const search = useSearchStore()
const ui = useUiStore()
const { selected, shown, isLive } = storeToRefs(session)

const current = computed(() => shown.value?.cycle ?? selected.value?.newestCycle ?? 0)
const total = computed(() => selected.value?.newestCycle ?? 0)
const oldest = computed(() => selected.value?.oldestCycle ?? 0)

const editing = ref(false)
const draft = ref<string | number>('')
const input = ref<HTMLInputElement | null>(null)

async function edit() {
  draft.value = String(current.value)
  editing.value = true
  await nextTick()
  input.value?.select()
}

function commit() {
  editing.value = false
  const n = Number(draft.value)
  if (String(draft.value).trim() !== '' && Number.isFinite(n)) session.goToCycle(n)
}

/** O ciclo com atividade mais próximo na direção dada, lendo as faixas de ciclos em blocos; nulo quando não há mais nenhum. */
const WINDOW = 100
async function relevantFrom(direction: 1 | -1): Promise<number | null> {
  const agent = session.selectedAgent
  if (!agent) return null
  let from = current.value + direction
  while (from >= oldest.value && from <= total.value) {
    const start = direction > 0 ? from : Math.max(oldest.value, from - WINDOW + 1)
    const end = direction > 0 ? Math.min(total.value, from + WINDOW - 1) : from
    const res = await cyclesService.range(agent, start, end)
    const active = (res.data?.cycles ?? []).filter((c) => c.phases.sense || c.phases.deliberate || c.phases.act).map((c) => c.cycle)
    if (active.length) return direction > 0 ? Math.min(...active) : Math.max(...active)
    from = direction > 0 ? end + 1 : start - 1
  }
  return null
}

const skipping = ref(false)
/** Com "só os acertos" ligado e uma busca ativa, anterior e próximo saltam entre os ciclos com resultado; com "só os relevantes", pulam os ciclos sem atividade. */
async function stepBy(direction: 1 | -1) {
  if (search.onlyHits && search.active) {
    const target = search.hitCycle(current.value, direction)
    if (target != null) session.goToCycle(target)
    return
  }
  if (ui.relevantOnly) {
    if (skipping.value) return
    skipping.value = true
    try {
      const target = await relevantFrom(direction)
      if (target != null) session.goToCycle(target)
    } finally {
      skipping.value = false
    }
    return
  }
  session.step(direction)
}

const atFirst = computed(() => current.value <= oldest.value)
const op = (dim: boolean) => (dim ? 0.35 : 1)
</script>

<template>
  <div v-if="selected" class="mi-cyc" data-tour="cycles">
    <div class="mi-cycgroup">
      <button type="button" class="mi-btn mi-icon" title="First cycle" aria-label="First cycle" :style="{ opacity: op(atFirst) }" @click="session.goToCycle(oldest)"><Icon name="first" /></button>
      <button type="button" class="mi-btn mi-icon" title="Previous cycle" aria-label="Previous cycle" :style="{ opacity: op(atFirst) }" @click="stepBy(-1)"><Icon name="previous" /></button>
      <button type="button" class="mi-btn mi-icon" title="Next cycle" aria-label="Next cycle" :style="{ opacity: op(isLive) }" @click="stepBy(1)"><Icon name="next" /></button>
      <button type="button" class="mi-btn mi-icon" title="Go to the last cycle" aria-label="Go to the last cycle" data-tour="live" :style="{ opacity: op(isLive) }" @click="session.goLive()"><Icon name="last" /></button>
    </div>
    <span class="mi-cycinfo" :title="isLive ? undefined : `Current cycle of ${total}`">
      <Icon name="cycle-current" />
      <input v-if="editing" ref="input" v-model="draft" type="number" class="mi-cycinput" aria-label="Go to cycle" :min="oldest" :max="total" @keydown.enter="commit" @keydown.esc="editing = false" @blur="commit" />
      <button v-else type="button" class="mi-cyclink" title="Click to go to a specific cycle" aria-label="Go to a specific cycle" style="background: transparent; cursor: text; font-size: calc(11.5px * var(--font-scale, 1)); font-variant-numeric: tabular-nums; margin: 0" @click="edit">{{ current }}</button>
      <span v-if="!isLive" style="position: absolute; left: 100%; top: 50%; transform: translateY(-50%); margin-left: calc(var(--sp-8) * -1); white-space: nowrap; color: var(--c-8a8f99)">/ {{ total }}</span>
    </span>
  </div>
</template>
