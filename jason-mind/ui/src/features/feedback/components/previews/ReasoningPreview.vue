<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import PreviewPanel from './PreviewPanel.vue'
</script>

<template>
  <PreviewPanel :tabs="[{ icon: 'reasoning', label: $t('panel.reason') }, { icon: 'console', label: $t('panel.console') }, { icon: 'message', label: $t('panel.msgs') }]">
    <div style="position: relative; height: 186px">
      <div class="mi-gphasehead"><Icon name="phase-act" />Act</div>
      <svg width="100%" height="100%" style="position: absolute; inset: 0; pointer-events: none">
        <g fill="none" stroke="var(--text-muted)" stroke-width="1.2">
          <path d="M170 48H300" />
          <path d="M448 82C490 82 490 110 380 110M448 82C515 82 515 140 432 140M448 82C540 82 540 170 434 170" />
        </g>
      </svg>
      <span class="mi-gstep" style="position: absolute; left: 30px; top: 36px"><Icon name="intention" />Select intention</span>
      <span class="mi-gstep" style="position: absolute; left: 302px; top: 36px"><Icon name="chip-intended-means" />Execute intention</span>
      <span style="position: absolute; left: 30px; top: 70px"><EntityChip type="intention" label="Intention" icon :id-badge="128" static /></span>
      <span style="position: absolute; left: 302px; top: 70px"><EntityChip type="intendedMeans" label="+!next_step(16,16)" icon :id-badge="131" static /></span>
      <span style="position: absolute; left: 302px; top: 100px"><EntityChip type="belief" label="last_dir(right)" icon static /></span>
      <span style="position: absolute; left: 302px; top: 130px"><EntityChip type="event" label="-last_dir(right)" icon :id-badge="133" static /></span>
      <span style="position: absolute; left: 302px; top: 160px"><EntityChip type="event" label="+last_dir(right)" icon :id-badge="134" static /></span>
    </div>
  </PreviewPanel>
</template>
