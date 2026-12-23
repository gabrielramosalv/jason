<script setup lang="ts">
import { Icon } from '@/shared/ui'

/** Chip de uma citação do código-fonte (arquivo e linhas, ou um trecho que existe nele): o mesmo desenho dos chips das entidades, neutro e com o ícone `<>`. */
defineProps<{ label: string; title?: string }>()
</script>

<template>
  <button type="button" class="mi-belief" :title="title ?? label">
    <span class="mi-bchip" style="display: inline-flex; align-items: center; gap: var(--sp-4); background: var(--ov-08); color: var(--text)">
      <Icon name="code" />
      <span>{{ label }}</span>
    </span>
  </button>
</template>
