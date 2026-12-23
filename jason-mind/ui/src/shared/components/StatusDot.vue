<script setup lang="ts">
/** O ponto de atividade de um agente: a cor vem de `agentDot(agent)`. */
defineProps<{ color: string }>()
</script>

<template>
  <span class="mi-dot" :style="{ background: color }" />
</template>
