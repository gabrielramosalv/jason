<script setup lang="ts">
import { Icon } from '@/shared/ui'
import TimelinePreview from './TimelinePreview.vue'
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: var(--sp-12)">
    <div class="mi-zoombox" style="align-self: center; gap: var(--sp-12); padding: var(--sp-8) var(--sp-16); opacity: 1">
      <Icon name="search-small" />
      <span class="mi-tlq" style="width: 190px">last_dir</span>
      <Icon name="intention" /><Icon name="belief" /><Icon name="message" /><Icon name="event" />
      <span style="color: var(--text-muted); font-size: var(--fs-small)">1 of 5581</span>
      <Icon name="result-previous" /><Icon name="result-next" /><Icon name="close" />
    </div>
    <TimelinePreview />
  </div>
</template>
