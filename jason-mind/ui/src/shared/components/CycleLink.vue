<script setup lang="ts">
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/** Número de um ciclo como a interface o mostra: ícone e número num botão que leva a ele (Messages, Console e o chat). */
withDefaults(defineProps<{ cycle: number | string; title: string; icon?: IconName }>(), { icon: 'cycle' })
</script>

<template>
  <button type="button" class="mi-cyclink" :title="title"><Icon :name="icon" />{{ cycle }}</button>
</template>
