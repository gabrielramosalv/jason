<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import PreviewPanel from './PreviewPanel.vue'

/** O programa do agente, com a linha em execução e as variáveis dela. */
type Token = [string, string?]
const LINES: { n: number; tokens: Token[]; current?: boolean }[] = [
  { n: 87, tokens: [['+!around(X,Y)', 'function'], [' : not '], ['around', 'type'], ['(X,Y)']] },
  { n: 88, tokens: [['   <- '], ['!next_step', 'function'], ['(X,Y);']] },
  { n: 89, tokens: [['      !!around(X,Y).']] },
  { n: 90, tokens: [['']] },
  { n: 93, tokens: [['+!next_step(X,Y)', 'function']] },
  { n: 94, tokens: [['   :  '], ['pos', 'type'], ['(AgX,AgY)']] },
  { n: 95, tokens: [['   <- jia.get_direction(AgX, AgY, X, Y, D);']] },
  { n: 97, tokens: [['      -+'], ['last_dir', 'type'], ['('], ['D', 'variable'], [');']], current: true },
  { n: 98, tokens: [['      '], ['do', 'type'], ['(D).']] },
]
</script>

<template>
  <PreviewPanel :tabs="[{ icon: 'code', label: 'Source code' }]">
    <div style="display: flex; gap: 6px; padding: 0 8px 6px">
      <EntityChip type="intendedMeans" label="+!around(16,16)" icon :id-badge="129" static />
      <EntityChip type="intendedMeans" label="+!next_step(16,16)" icon :id-badge="131" static />
    </div>
    <div style="display: flex; gap: 6px; padding: 0 6px">
      <div class="mi-editor" style="flex: 1 1 0; min-width: 0; overflow: hidden; font-size: calc(12.8px * var(--font-scale, 1))">
        <div v-for="l in LINES" :key="l.n" class="mi-eline" :style="l.current ? { background: 'var(--c-e4d3f7)', boxShadow: 'inset 3px 0 0 var(--c-6d3aa6)' } : undefined">
          <span class="mi-egut" />
          <span class="mi-enum">{{ l.n }}</span>
          <span class="mi-ecode"><span v-for="(t, i) in l.tokens" :key="i" :style="t[1] ? { color: `var(--hl-${t[1]})` } : undefined">{{ t[0] }}</span></span>
        </div>
      </div>
      <div style="flex: 0 0 130px; font-family: ui-monospace, Consolas, monospace; font-size: calc(12px * var(--font-scale, 1)); line-height: 2">
        <div style="color: var(--c-8a8f99)">{ } Variables</div>
        <div><b>X</b> 16</div>
        <div><b>Y</b> 16</div>
        <div><b>D</b> right</div>
      </div>
    </div>
  </PreviewPanel>
</template>
