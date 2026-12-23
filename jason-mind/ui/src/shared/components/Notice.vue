<script setup lang="ts">
/** Aviso em caixa (erro ou atenção) dentro de um painel ou diálogo; `rounded` para o aviso que fica solto no meio do conteúdo. */
defineProps<{ rounded?: boolean }>()
</script>

<template>
  <div class="mi-warnbox" :style="rounded ? { borderRadius: 'var(--r-md)' } : undefined"><slot /></div>
</template>
