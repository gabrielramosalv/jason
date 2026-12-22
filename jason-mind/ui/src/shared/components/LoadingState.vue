<script setup lang="ts">
import Spinner from '@/shared/ui/Spinner.vue'

/** O estado de carregamento: o indicador animado e o que está sendo carregado, centralizado onde o conteúdo vai aparecer. */
defineProps<{ label?: string }>()
</script>

<template>
  <div class="mi-loading" role="status" aria-live="polite">
    <Spinner :size="20" class="mi-loading-icon" />
    <span class="mi-muted">{{ label ?? 'Loading…' }}</span>
  </div>
</template>
