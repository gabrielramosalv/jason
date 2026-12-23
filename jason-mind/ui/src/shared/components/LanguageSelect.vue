<script setup lang="ts">
import { LOCALES, locale, setLocale } from '@/shared/i18n'
import type { Locale } from '@/shared/i18n'
import { Select } from '@/shared/ui'

/** Combobox de idioma da interface; o mesmo nas Settings e na tela de boas-vindas. Cada idioma aparece no próprio nome. */
defineProps<{ width?: string }>()
</script>

<template>
  <Select :model-value="locale" :options="LOCALES.map((l) => ({ value: l.value, label: l.label }))" :label="$t('common.language')" :width="width ?? '150px'" @update:model-value="setLocale($event as Locale)" />
</template>
