<script setup lang="ts">
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/** Um painel como os do app: o cabeçalho com título ou abas e o corpo. */
defineProps<{ tabs: { icon: IconName; label: string; count?: number }[] }>()
</script>

<template>
  <section class="mi-panel mi-card" style="display: flex; flex-direction: column; min-width: 0; overflow: hidden; padding-bottom: 8px">
    <div class="mi-ph">
      <div class="mi-tabs">
        <span v-for="(t, i) in tabs" :key="t.label" class="mi-tabwrap">
          <span class="mi-tabbtn" :style="{ color: i ? 'var(--c-5b5f6b)' : 'var(--c-1f2329)', background: i ? 'transparent' : 'var(--sel-hover)' }">
            <Icon :name="t.icon" /> {{ t.label }} <span v-if="t.count !== undefined" class="mi-count">{{ t.count }}</span>
          </span>
        </span>
      </div>
    </div>
    <div style="min-width: 0"><slot /></div>
  </section>
</template>
