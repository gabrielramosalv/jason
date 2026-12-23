<script setup lang="ts">
/** Linha de menu ou lista de escolha (28 px): `selected` pinta o fundo de seleção; o conteúdo vai no slot. `role` padrão `menuitem`. */
withDefaults(defineProps<{ selected?: boolean; role?: 'menuitem' | 'option' | 'menuitemradio' }>(), { selected: false, role: 'menuitem' })
</script>

<template>
  <button
    type="button"
    class="mi-row mi-menuitem-row"
    :role="role"
    :aria-selected="role === 'option' ? selected : undefined"
    :aria-checked="role === 'menuitemradio' ? selected : undefined"
    :style="selected ? { background: 'var(--sel-bg)' } : undefined"
  >
    <slot />
  </button>
</template>
