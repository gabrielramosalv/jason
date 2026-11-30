<script setup lang="ts">
import { computed } from 'vue'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/**
 * O selo redondo de uma ação (criou, mudou, removeu, escolheu, não escolheu, enviou...): um círculo de 16 px com o ícone no
 * tamanho do "+" e do "−". É o mesmo no Reasoning, nos chips dos outros painéis e no Life cycle. O check e o X usam a versão
 * pequena, desenhada na mesma caixa e com a mesma grossura do "+".
 */
const props = defineProps<{ icon: IconName; label: string; interactive?: boolean }>()
const name = computed<IconName>(() => (props.icon === 'verdict-ok' ? 'check-sm' : props.icon === 'verdict-no' ? 'x-sm' : props.icon))
</script>

<template>
  <span class="mi-gbadge" :role="interactive ? 'button' : 'img'" :aria-label="label" :title="label"><Icon :name="name" :size="name === 'chip-action' ? 9 : undefined" /></span>
</template>
