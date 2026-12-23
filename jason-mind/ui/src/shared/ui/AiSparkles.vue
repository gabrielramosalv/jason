<script setup lang="ts">
/**
 * Indicador da IA trabalhando (pensando, respondendo, escrevendo sugestões e títulos): as faíscas do chat, só com animação de opacidade (nada gira). O carregamento que não é da IA usa `Spinner`.
 * Usa a cor do texto onde estiver (`currentColor`), então acompanha o contraste do fundo e dos botões primários.
 * Com Reduce animations ligado a regra global para a animação e as faíscas ficam fixas.
 */
withDefaults(defineProps<{ size?: number }>(), { size: 14 })
</script>

<template>
  <svg class="mi-ai-icon" :width="size" :height="size" viewBox="0 0 18 18" fill="none" stroke="currentColor" :stroke-width="(1.4 * 18) / size" stroke-linejoin="round" role="img" aria-label="Working">
    <path class="mi-ai-big" d="M7 2C7.5 5.7 8.3 6.5 12 7C8.3 7.5 7.5 8.3 7 12C6.5 8.3 5.7 7.5 2 7C5.7 6.5 6.5 5.7 7 2Z" />
    <path class="mi-ai-small" d="M13.5 10.5C13.7 12.3 14 12.6 15.8 12.8C14 13 13.7 13.3 13.5 15.1C13.3 13.3 13 13 11.2 12.8C13 12.6 13.3 12.3 13.5 10.5Z" />
  </svg>
</template>

<style scoped>
.mi-ai-icon { flex: none; }
.mi-ai-big { animation: mi-ai-pulse 1.6s ease-in-out infinite; }
.mi-ai-small { animation: mi-ai-pulse 1.6s ease-in-out infinite 0.5s; }
@keyframes mi-ai-pulse { 0%, 100% { opacity: var(--op-faint); } 50% { opacity: 1; } }
</style>
