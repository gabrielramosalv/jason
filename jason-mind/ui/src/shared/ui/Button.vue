<script setup lang="ts">
import { computed, ref, useAttrs } from 'vue'
import Spinner from './Spinner.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{ variant?: 'default' | 'primary' | 'soft' | 'danger' | 'ghost'; disabled?: boolean; pressed?: boolean; loading?: boolean }>(),
  { variant: 'default', loading: undefined },
)

const attrs = useAttrs()
/** Quando o handler de `click` devolve uma Promise, o botão mostra o spinner e fica desabilitado até ela terminar. */
const pending = ref(false)
const busy = computed(() => props.loading ?? pending.value)
const rest = computed(() => {
  const { onClick: _ignored, ...others } = attrs
  return others
})

async function onClick(event: MouseEvent) {
  if (busy.value) return
  const handlers = ([] as unknown[]).concat(attrs.onClick ?? []) as Array<(e: MouseEvent) => unknown>
  const results = handlers.map((h) => h(event))
  const promises = results.filter((r): r is PromiseLike<unknown> => !!r && typeof (r as PromiseLike<unknown>).then === 'function')
  if (!promises.length) return
  pending.value = true
  try {
    await Promise.allSettled(promises)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <button
    v-bind="rest"
    type="button"
    class="mi-btn"
    :class="variant !== 'default' && variant"
    :disabled="disabled || busy"
    :aria-pressed="pressed"
    :aria-busy="busy || undefined"
    @click="onClick"
  >
    <Spinner v-if="busy" class="mi-btn-spin-over" :size="14" />
    <span class="mi-btn-content" :class="{ 'mi-btn-hidden': busy }"><slot /></span>
  </button>
</template>
