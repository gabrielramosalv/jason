<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import Spinner from '@/shared/ui/Spinner.vue'
import { useSessionStore } from '@/stores/session.store'

/** Aviso de conexão perdida: aparece quando o Mind API segue sem responder por alguns segundos e some sozinho quando volta. */
const GRACE_MS = 2500
const { masError } = storeToRefs(useSessionStore())
const lost = ref(false)
let timer = 0

watch(
  masError,
  (error) => {
    window.clearTimeout(timer)
    if (!error) {
      lost.value = false
      return
    }
    timer = window.setTimeout(() => (lost.value = true), GRACE_MS)
  },
  { immediate: true },
)
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <div v-if="lost" class="mi-conn" role="alert">
    <Spinner :size="14" />
    <span><strong>Connection lost.</strong> The Mind API is not responding; it may have stopped or the MAS has ended. Trying again…</span>
  </div>
</template>
