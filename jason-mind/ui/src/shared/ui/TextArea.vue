<script setup lang="ts">
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })

/** Área de texto de várias linhas, com o mesmo desenho do campo de uma linha. */
const model = defineModel<string>()
const area = ref<HTMLTextAreaElement | null>(null)
defineExpose({ focus: () => area.value?.focus() })
</script>

<template>
  <textarea ref="area" v-bind="$attrs" v-model="model" class="mi-field mi-field-area" />
</template>
