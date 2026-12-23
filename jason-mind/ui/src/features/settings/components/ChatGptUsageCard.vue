<script setup lang="ts">
import SettingRow from '@/shared/components/SettingRow.vue'
import { onMounted, ref } from 'vue'
import { formatDate, formatNumber } from '@/shared/i18n'
import { CHATGPT_USAGE_URL, chatGptService } from '@/features/chat/services/chatgpt.service'
import type { ChatGptUsage } from '@/features/chat/services/chatgpt.service'

/**
 * "Usage from Mind": o que o Mind gastou do plano ChatGPT (hoje e desde que começou a contar). Não é o percentual do plano,
 * que só o ChatGPT sabe; o link leva à página de uso dele.
 */
const usage = ref<ChatGptUsage | null>(null)
const failed = ref(false)

async function load() {
  try {
    usage.value = await chatGptService.usage()
    failed.value = false
  } catch {
    failed.value = true
  }
}
onMounted(load)
defineExpose({ load })

/** `since` vem do Mind API como instante ISO; mostra só a data no idioma da interface. */
const sinceDate = (iso: string) => (Number.isNaN(Date.parse(iso)) ? iso : formatDate(Date.parse(iso)))
const n = (value: number) => formatNumber(value)
</script>

<template>
  <div class="mi-usage">
    <SettingRow><span style="font-weight: var(--fw-medium)">{{ $t('usage.title') }}</span><a :href="CHATGPT_USAGE_URL" target="_blank" rel="noopener noreferrer">{{ $t('usage.manage') }}</a></SettingRow>
    <p v-if="failed" class="mi-muted">{{ $t('usage.failed') }}</p>
    <table v-else-if="usage" class="mi-usage-table">
      <thead><tr><th /><th>{{ $t('usage.input') }}</th><th>{{ $t('usage.output') }}</th><th>{{ $t('usage.requests') }}</th></tr></thead>
      <tbody>
        <tr><th>{{ $t('usage.today') }}</th><td>{{ n(usage.today.input) }}</td><td>{{ n(usage.today.output) }}</td><td>{{ n(usage.today.requests) }}</td></tr>
        <tr><th>{{ $t('usage.total') }}</th><td>{{ n(usage.total.input) }}</td><td>{{ n(usage.total.output) }}</td><td>{{ n(usage.total.requests) }}</td></tr>
      </tbody>
    </table>
    <p class="mi-muted" style="line-height: var(--lh-snug); margin: 0">
      {{ $t('usage.note', { since: usage ? $t('usage.since', { date: sinceDate(usage.since) }) : '' }) }}
    </p>
  </div>
</template>

<style scoped>
.mi-usage { display: flex; flex-direction: column; gap: var(--sp-4); }
.mi-usage-table { width: 100%; border-collapse: collapse; font-size: var(--fs-small); }
.mi-usage-table th, .mi-usage-table td { padding: var(--sp-4) var(--sp-8); text-align: right; font-weight: var(--fw-regular); }
.mi-usage-table th:first-child { text-align: left; padding-left: 0; }
.mi-usage-table thead th { color: var(--text-muted); font-size: var(--fs-caption); }
.mi-usage-table tbody tr { border-top: 1px solid var(--bd); }
</style>
