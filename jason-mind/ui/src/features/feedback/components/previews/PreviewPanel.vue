<script setup lang="ts">
import Count from '@/shared/components/Count.vue'
import { Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'

/** Um painel como os do app: o cabeçalho com título ou abas e o corpo. */
defineProps<{ tabs: { icon: IconName; label: string; count?: number }[] }>()
</script>

<template>
  <section class="mi-panel mi-card" style="display: flex; flex-direction: column; min-width: 0; overflow: hidden; padding-bottom: var(--sp-8)">
    <div class="mi-ph">
      <div class="mi-tabs">
        <span v-for="(t, i) in tabs" :key="t.label" class="mi-tabwrap">
          <span class="mi-tabbtn" :style="{ color: i ? 'var(--text-muted)' : 'var(--text)', background: i ? 'transparent' : 'var(--sel-hover)' }">
            <Icon :name="t.icon" /> {{ t.label }} <Count v-if="t.count !== undefined">{{ t.count }}</Count>
          </span>
        </span>
      </div>
    </div>
    <div style="min-width: 0"><slot /></div>
  </section>
</template>
