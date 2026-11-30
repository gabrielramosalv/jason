<script setup lang="ts">
/** O estado de carregamento: um indicador girando e o que está sendo carregado, centralizado onde o conteúdo vai aparecer. */
defineProps<{ label?: string }>()
</script>

<template>
  <div class="mi-loading" role="status" aria-live="polite">
    <span class="mi-spinner" aria-hidden="true" />
    <span class="mi-muted">{{ label ?? 'Loading…' }}</span>
  </div>
</template>
