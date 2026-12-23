<script setup lang="ts">
import { Icon } from '@/shared/ui'

/** Uma célula por ciclo, com o que aconteceu em cada fase. */
const PHASES = ['phase-sense', 'phase-deliberate', 'phase-act'] as const
const CELLS = ['111', '001', '011', '101', '001', '111', '010', '001', '101', '011', '001'].map((on, i) => ({ n: 4309 + i, on }))
</script>

<template>
  <div class="mi-panel mi-card" style="position: relative; display: flex; justify-content: center; padding: var(--sp-16) 0; overflow: hidden">
    <div style="position: relative; display: flex; padding: 0 var(--sp-12)">
      <div class="mi-tlline" style="left: 38px; right: 38px" />
      <div v-for="(c, i) in CELLS" :key="c.n" class="mi-tlcell" :aria-pressed="i === 7" style="width: 52px">
        <span class="mi-tlicons"><span v-for="(p, k) in PHASES" :key="p" :style="{ color: 'var(--tl-icon)', opacity: c.on[k] === '1' ? 1 : 0.18 }"><Icon :name="p" /></span></span>
        <span class="mi-tldot" :style="{ borderColor: i === 7 ? 'var(--blue)' : 'transparent' }"><span style="background: var(--tl-on)" /></span>
        <span class="mi-tlnum">{{ c.n }}</span>
      </div>
    </div>
  </div>
</template>
