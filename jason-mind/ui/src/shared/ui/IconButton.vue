<script setup lang="ts">
import { computed, ref, useAttrs } from 'vue'
import Icon from './Icon.vue'
import Spinner from './Spinner.vue'
import type { IconName } from './icons'

/** Botão quadrado de 28 px só com ícone (a base de quase toda a barra de ferramentas). */
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{ icon: IconName; label: string; selected?: boolean; pressed?: boolean; muted?: boolean; primary?: boolean; dot?: boolean; size?: number; strong?: boolean; loading?: boolean }>(),
  { selected: undefined, pressed: undefined, muted: false, primary: false, dot: false, strong: false, loading: undefined },
)
const attrs = useAttrs()
/** Como no Button: um `click` que devolve Promise mostra o spinner e desabilita o botão até ela terminar. */
const pending = ref(false)
const busy = computed(() => props.loading ?? pending.value)
const rest = computed(() => {
  const { onClick: _ignored, ...others } = attrs
  return others
})
async function onClick(event: MouseEvent) {
  if (busy.value) return
  const handlers = ([] as unknown[]).concat(attrs.onClick ?? []) as Array<(e: MouseEvent) => unknown>
  const promises = handlers.map((h) => h(event)).filter((r): r is PromiseLike<unknown> => !!r && typeof (r as PromiseLike<unknown>).then === 'function')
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
    class="mi-btn mi-icon"
    :class="{ 'mi-x': muted && !primary, primary }"
    :title="label"
    :aria-label="label"
    :aria-selected="selected"
    :aria-pressed="pressed"
    :aria-busy="busy || undefined"
    :disabled="busy || (rest.disabled !== undefined && rest.disabled !== false)"
    @click="onClick"
    :style="{ position: 'relative', ...(primary ? {} : { color: selected || strong ? 'var(--text)' : 'var(--text-muted)' }), ...(selected && !primary ? { background: 'var(--sel-hover)' } : {}) }"
  >
    <Spinner v-if="busy" class="mi-btn-spin-over" :size="14" style="color: var(--text-muted)" />
    <Icon :name="icon" :size="size" :style="busy ? { visibility: 'hidden' } : undefined" />
    <span v-if="dot" class="mi-newdot" aria-hidden="true" title="New" />
  </button>
</template>
