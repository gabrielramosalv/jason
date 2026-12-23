<script setup lang="ts">
import Icon from './Icon.vue'
import type { IconName } from './icons'

/** Interruptor de duas posições (role switch). `icon` mostra um ícone no botão que desliza; o título e o rótulo acessível vêm de `label`. */
defineProps<{ label: string; title?: string; icon?: IconName }>()
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <button type="button" role="switch" class="mi-switch" :aria-checked="on" :aria-label="label" :title="title ?? label" @click="on = !on">
    <span class="mi-knob" :style="{ left: on ? '22px' : '2px' }"><Icon v-if="icon" :name="icon" /></span>
  </button>
</template>
