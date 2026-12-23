<script setup lang="ts" generic="T extends string | number">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Icon from './Icon.vue'

/**
 * Combobox: o gatilho tem o desenho do botão padrão e a lista abre como o popover da interface (mesma superfície flutuante, itens de menu,
 * hover e item selecionado). Teclado: setas, Home e End, Enter ou espaço escolhem, Esc fecha, digitar vai ao item que começa com as letras.
 * A lista vai para `.mi-root` e se posiciona pela tela, então não é cortada por painéis nem diálogos.
 */
const props = defineProps<{ options: { value: T; label: string }[]; label?: string; width?: string; disabled?: boolean }>()
const model = defineModel<T>()

const open = ref(false)
const trigger = ref<HTMLButtonElement | null>(null)
const list = ref<HTMLElement | null>(null)
const active = ref(0)
const pos = ref({ left: 0, top: 0, minWidth: 0, maxHeight: 280 })
const uid = `mi-sel-${Math.random().toString(36).slice(2, 8)}`
const current = computed(() => props.options.find((o) => o.value === model.value) ?? null)
let typed = ''
let typedAt = 0

function place() {
  const r = trigger.value?.getBoundingClientRect()
  if (!r) return
  const below = window.innerHeight - r.bottom - 8
  const above = r.top - 8
  const up = below < 160 && above > below
  pos.value = { left: r.left, top: up ? Math.max(8, r.top - Math.min(280, above) - 4) : r.bottom + 4, minWidth: r.width, maxHeight: Math.min(280, up ? above : below) }
}
async function show() {
  if (props.disabled) return
  place()
  active.value = Math.max(0, props.options.findIndex((o) => o.value === model.value))
  open.value = true
  await nextTick()
  list.value?.focus()
  list.value?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
}
function close(refocus = true) {
  open.value = false
  if (refocus) trigger.value?.focus()
}
function choose(index: number) {
  const option = props.options[index]
  if (option) model.value = option.value
  close()
}
function move(to: number) {
  active.value = Math.min(props.options.length - 1, Math.max(0, to))
  void nextTick(() => list.value?.querySelector(`#${uid}-${active.value}`)?.scrollIntoView({ block: 'nearest' }))
}
function onListKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') move(active.value + 1)
  else if (e.key === 'ArrowUp') move(active.value - 1)
  else if (e.key === 'Home') move(0)
  else if (e.key === 'End') move(props.options.length - 1)
  else if (e.key === 'Enter' || e.key === ' ') choose(active.value)
  else if (e.key === 'Escape') close()
  else if (e.key === 'Tab') close(false)
  else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
    const now = Date.now()
    typed = now - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase()
    typedAt = now
    const hit = props.options.findIndex((o) => o.label.toLowerCase().startsWith(typed))
    if (hit >= 0) move(hit)
    return
  } else return
  e.preventDefault()
}
function onTriggerKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    void show()
  }
}
function onOutside(e: PointerEvent) {
  const t = e.target as Node
  if (!list.value?.contains(t) && !trigger.value?.contains(t)) close(false)
}
watch(open, (on) => {
  if (on) {
    document.addEventListener('pointerdown', onOutside, true)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
  } else {
    document.removeEventListener('pointerdown', onOutside, true)
    window.removeEventListener('resize', place)
    window.removeEventListener('scroll', place, true)
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutside, true)
  window.removeEventListener('resize', place)
  window.removeEventListener('scroll', place, true)
})
</script>

<template>
  <button
    ref="trigger"
    type="button"
    class="mi-btn mi-select"
    role="combobox"
    aria-haspopup="listbox"
    :aria-expanded="open"
    :aria-controls="`${uid}-list`"
    :aria-label="label"
    :disabled="disabled"
    :style="{ width }"
    @click="open ? close() : show()"
    @keydown="onTriggerKey"
  >
    <span class="mi-select-value">{{ current?.label ?? '' }}</span>
    <Icon name="chevron-down" :size="12" />
  </button>
  <Teleport to=".mi-root">
    <ul
      v-if="open"
      :id="`${uid}-list`"
      ref="list"
      class="mi-pop mi-select-list"
      role="listbox"
      tabindex="-1"
      :aria-label="label"
      :aria-activedescendant="`${uid}-${active}`"
      :style="{ position: 'fixed', left: `${pos.left}px`, top: `${pos.top}px`, minWidth: `${pos.minWidth}px`, maxHeight: `${pos.maxHeight}px`, listStyle: 'none', margin: 0 }"
      @keydown="onListKey"
    >
      <li
        v-for="(o, i) in options"
        :id="`${uid}-${i}`"
        :key="String(o.value)"
        class="mi-row mi-lineopt"
        role="option"
        :aria-selected="o.value === model"
        :data-active="i === active"
        @pointermove="active = i"
        @click="choose(i)"
      >
        <span class="mi-select-check"><Icon v-if="o.value === model" name="check" :size="12" /></span>
        {{ o.label }}
      </li>
    </ul>
  </Teleport>
</template>
