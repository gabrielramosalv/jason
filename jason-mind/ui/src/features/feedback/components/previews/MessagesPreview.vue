<script setup lang="ts">
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import PreviewPanel from './PreviewPanel.vue'

const ROWS = [
  { from: 'miner1', perf: 'tell', to: 'leader', text: 'init_pos(3,1,0)', cycle: 76 },
  { from: 'leader', perf: 'tell', to: 'miner1', text: 'quad(3,1,0,0,16,16)', cycle: 98, out: true },
  { from: 'miner1', perf: 'tell', to: 'leader', text: 'bid(gold(20,21),10000)', cycle: 341 },
]
</script>

<template>
  <PreviewPanel :tabs="[{ icon: 'message', label: 'Messages' }, { icon: 'reasoning', label: 'Reasoning' }, { icon: 'console', label: 'Console' }]">
    <div style="display: flex; gap: 6px; height: 100%; padding: 0 6px 6px">
      <nav class="mi-contacts" style="flex: 0 0 150px">
        <div v-for="(c, i) in ['All', 'leader', 'miner2', 'miner3']" :key="c" class="mi-row mi-ct" :style="{ padding: '8px', background: i ? undefined : 'var(--sel-code)' }"><strong style="font-weight: 500">{{ c }}</strong></div>
      </nav>
      <div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 4px">
        <div v-for="r in ROWS" :key="r.text" class="mi-bubble" :style="{ alignSelf: r.out ? 'flex-end' : 'flex-start', background: r.out ? 'var(--msg-out-bg)' : 'var(--msg-in-bg)', borderColor: r.out ? 'var(--msg-out-bd)' : 'var(--msg-in-bd)', borderRadius: '12px' }">
          <span style="color: var(--c-8a8f99); font-size: calc(11.5px * var(--font-scale, 1))"><b style="color: var(--c-1f2329)">{{ r.from }}</b> {{ r.perf }} <b style="color: var(--c-1f2329)">{{ r.to }}</b></span>
          <div style="display: flex; align-items: center; gap: 14px">
            <EntityChip type="belief" :label="r.text" static />
            <span style="margin-left: auto; color: var(--c-8a8f99); font-size: calc(11.5px * var(--font-scale, 1)); display: inline-flex; align-items: center; gap: 4px"><Icon name="cycle" />{{ r.cycle }}</span>
          </div>
        </div>
      </div>
    </div>
  </PreviewPanel>
</template>
