<script setup lang="ts" generic="T extends string | number">
import { computed } from 'vue'
import Icon from './Icon.vue'
import type { IconName } from './icons'

/** Grupo de escolha única (radiogroup): o selecionado fica no cinza de estado ligado, as setas movem a seleção e o Tab entra só no selecionado. `fill` reparte a largura em colunas iguais. */
const props = defineProps<{ options: ReadonlyArray<{ value: T; label: string; icon?: IconName }>; label: string; fill?: boolean }>()
const model = defineModel<T | null | undefined>()
const active = computed(() => props.options.findIndex((o) => o.value === model.value))

function move(event: KeyboardEvent, from: number) {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (!step) return
  event.preventDefault()
  const next = props.options[(from + step + props.options.length) % props.options.length]
  if (!next) return
  model.value = next.value
  const group = (event.currentTarget as HTMLElement).parentElement
  ;(group?.querySelectorAll('button')[props.options.indexOf(next)] as HTMLElement | undefined)?.focus()
}
</script>

<template>
  <div class="mi-segmented" :class="{ 'mi-segmented-fill': fill }" role="radiogroup" :aria-label="label" :style="fill ? { '--seg-n': options.length } : undefined">
    <button
      v-for="(o, i) in options"
      :key="String(o.value)"
      type="button"
      class="mi-btn"
      role="radio"
      :aria-checked="o.value === model"
      :tabindex="o.value === model || (active < 0 && i === 0) ? 0 : -1"
      @click="model = o.value"
      @keydown="move($event, i)"
    >
      <Icon v-if="o.icon" :name="o.icon" />{{ o.label }}
    </button>
  </div>
</template>
