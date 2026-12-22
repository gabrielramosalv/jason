<script setup lang="ts">
import { computed } from 'vue'

/**
 * JSON com destaque de sintaxe, montado por nós do Vue (sem v-html): o conteúdo vem do modelo e do sistema inspecionado.
 * Usa os tokens de cor do Source code (`--hl-*`), que já mudam com o tema. Texto que não é JSON aparece sem destaque.
 */
const props = defineProps<{ text: string }>()

type Kind = 'key' | 'string' | 'number' | 'keyword' | 'punct' | 'plain'
const TOKEN = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],:])/g

const parts = computed(() => {
  const source = props.text
  const out: { kind: Kind; text: string }[] = []
  let last = 0
  for (const m of source.matchAll(TOKEN)) {
    const at = m.index ?? 0
    if (at > last) out.push({ kind: 'plain', text: source.slice(last, at) })
    if (m[1] !== undefined) {
      out.push({ kind: m[2] ? 'key' : 'string', text: m[1] })
      if (m[2]) out.push({ kind: 'punct', text: m[2] })
    } else if (m[3] !== undefined) out.push({ kind: 'number', text: m[3] })
    else if (m[4] !== undefined) out.push({ kind: 'keyword', text: m[4] })
    else out.push({ kind: 'punct', text: m[5]! })
    last = at + m[0].length
  }
  if (last < source.length) out.push({ kind: 'plain', text: source.slice(last) })
  return out
})
</script>

<template>
  <pre class="mi-json"><span v-for="(p, n) in parts" :key="n" :class="`mi-json-${p.kind}`">{{ p.text }}</span></pre>
</template>

<style scoped>
.mi-json-key { color: var(--hl-variable); }
.mi-json-string { color: var(--hl-string); }
.mi-json-number { color: var(--hl-number); }
.mi-json-keyword { color: var(--hl-keyword); }
.mi-json-punct { color: var(--hl-operator); }
</style>
