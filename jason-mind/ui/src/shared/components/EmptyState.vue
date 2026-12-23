<script setup lang="ts">
import { Button, Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import { useUiStore } from '@/stores/ui.store'

/** Estado vazio de um painel: ícone discreto, a frase e, quando ajuda, o atalho para os ciclos em que há algo para ver. */
defineProps<{ icon: IconName; text: string; relevant?: boolean }>()
const ui = useUiStore()
</script>

<template>
  <div class="mi-empty-c" role="status">
    <span class="mi-empty-ico"><Icon :name="icon" /></span>
    <span>{{ text }}</span>
    <Button v-if="relevant && !ui.relevantOnly" @click="ui.relevantOnly = true">{{ $t('shared.showRelevant') }}</Button>
  </div>
</template>
