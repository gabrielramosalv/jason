<script setup lang="ts">
import { Icon } from '@/shared/ui'
import TimelinePreview from './TimelinePreview.vue'
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <div class="mi-zoombox" style="align-self: center; gap: 12px; padding: 8px 14px; opacity: 1">
      <Icon name="search-small" />
      <span class="mi-tlq" style="width: 190px">last_dir</span>
      <Icon name="intention" /><Icon name="belief" /><Icon name="message" /><Icon name="event" />
      <span style="color: var(--c-8a8f99); font-size: calc(11.5px * var(--font-scale, 1))">1 of 5581</span>
      <Icon name="result-previous" /><Icon name="result-next" /><Icon name="close" />
    </div>
    <TimelinePreview />
  </div>
</template>
