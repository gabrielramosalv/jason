<script setup lang="ts">
import Spinner from '@/shared/ui/Spinner.vue'

/** O estado de carregamento: o indicador animado e o que está sendo carregado, centralizado onde o conteúdo vai aparecer. */
defineProps<{ label?: string; skeleton?: boolean }>()
</script>

<template>
  <div v-if="skeleton" class="mi-skeleton" role="status" aria-live="polite" :aria-label="label ?? $t('shared.loading')">
    <span v-for="w in [62, 88, 74, 48, 80]" :key="w" class="mi-skel" :style="{ width: `${w}%` }" />
  </div>
  <div v-else class="mi-loading" role="status" aria-live="polite">
    <Spinner :size="20" class="mi-loading-icon" />
    <span class="mi-muted">{{ label ?? $t('shared.loading') }}</span>
  </div>
</template>
