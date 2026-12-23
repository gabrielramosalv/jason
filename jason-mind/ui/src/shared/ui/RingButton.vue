<script setup lang="ts">
import { computed } from 'vue'

/** Botão com um anel de progresso (o do "Usage" do cabeçalho e o da janela de contexto do chat): o anel fica normal, em atenção a partir de 75% e em perigo a partir de 90%. */
const props = defineProps<{ percent: number; title: string; label: string; expanded?: boolean }>()

const R = 7
const C = 2 * Math.PI * R
const offset = computed(() => C * (1 - Math.min(100, Math.max(0, props.percent)) / 100))
const color = computed(() => (props.percent >= 90 ? 'var(--ring-bad)' : props.percent >= 75 ? 'var(--ring-warn)' : 'var(--text-muted)'))
</script>

<template>
  <button type="button" class="hd-btn" :title="title" :aria-label="label" aria-haspopup="dialog" :aria-expanded="expanded" style="position: relative">
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" :r="R" fill="none" stroke="var(--text-subtle)" stroke-opacity="0.55" stroke-width="2" />
      <circle cx="9" cy="9" :r="R" fill="none" :stroke="color" stroke-width="2" stroke-linecap="round" :stroke-dasharray="C" :stroke-dashoffset="offset" transform="rotate(-90 9 9)" style="transition: stroke-dashoffset var(--dur-slow)" />
    </svg>
    <slot />
  </button>
</template>
