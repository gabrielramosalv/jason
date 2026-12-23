<script setup lang="ts">
/**
 * Indicador de carregamento da aplicação (conexão, dados, painéis e botões): três pontos que pulsam em opacidade, em sequência, sem girar.
 * Usa a cor do texto onde estiver (`currentColor`), então acompanha o contraste do fundo e dos botões primários.
 * Com Reduce animations ligado a regra global para a animação e os pontos ficam cheios. As faíscas são só da IA (`AiSparkles`).
 */
withDefaults(defineProps<{ size?: number }>(), { size: 14 })
</script>

<template>
  <svg class="mi-spinner-icon" :width="size" :height="size" viewBox="0 0 18 18" fill="currentColor" role="img" aria-label="Loading">
    <circle class="mi-sp-dot" cx="3.5" cy="9" r="2" />
    <circle class="mi-sp-dot mi-sp-d2" cx="9" cy="9" r="2" />
    <circle class="mi-sp-dot mi-sp-d3" cx="14.5" cy="9" r="2" />
  </svg>
</template>

<style scoped>
.mi-spinner-icon { flex: none; }
.mi-sp-dot { animation: mi-sp-pulse 1.2s ease-in-out infinite; }
.mi-sp-d2 { animation-delay: 0.2s; }
.mi-sp-d3 { animation-delay: 0.4s; }
@keyframes mi-sp-pulse { 0%, 80%, 100% { opacity: var(--op-faint); } 40% { opacity: 1; } }
</style>
