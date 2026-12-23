<script setup lang="ts">
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })

/** Campo de texto, número ou busca de uma linha: a altura, o raio, a borda, o fundo e os estados do botão padrão. Com `bare`, sem borda nem fundo, para dentro de um controle composto (a busca em ciclos). */
const model = defineModel<string | number | null>()
defineProps<{ invalid?: boolean; bare?: boolean }>()
const input = ref<HTMLInputElement | null>(null)
defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select() })
</script>

<template>
  <input ref="input" v-bind="$attrs" v-model="model" class="mi-field" :class="{ 'mi-bad': invalid, 'mi-field-bare': bare }" :aria-invalid="invalid || undefined" />
</template>
