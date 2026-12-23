<script setup lang="ts">
import { IconButton } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import Icon from '@/shared/ui/Icon.vue'
import Count from './Count.vue'

/** O cabeçalho de um diálogo ou popover: título (com ícone e contador opcionais) e o botão de fechar à direita. */
defineProps<{ title: string; icon?: IconName; count?: number | null; closeLabel?: string; accent?: boolean }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="mi-ph">
    <h2 :style="{ ...(icon ? { display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-4)' } : {}), ...(accent ? { color: 'var(--accent)' } : {}) }">
      <Icon v-if="icon" :name="icon" />{{ title }}
    </h2>
    <Count v-if="count != null">{{ count }}</Count>
    <IconButton icon="close" :label="closeLabel ?? $t('common.close')" muted style="margin-left: auto" @click="emit('close')" />
  </div>
</template>
