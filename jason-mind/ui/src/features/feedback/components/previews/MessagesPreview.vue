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
  <PreviewPanel :tabs="[{ icon: 'message', label: $t('panel.msgs') }, { icon: 'reasoning', label: $t('panel.reason') }, { icon: 'console', label: $t('panel.console') }]">
    <div style="display: flex; gap: var(--sp-8); height: 100%; padding: 0 var(--sp-8) var(--sp-8)">
      <nav class="mi-contacts" style="flex: 0 0 150px">
        <div v-for="(c, i) in ['All', 'leader', 'miner2', 'miner3']" :key="c" class="mi-row mi-ct" :style="{ padding: 'var(--sp-8)', background: i ? undefined : 'var(--sel-code)' }"><strong style="font-weight: var(--fw-medium)">{{ c }}</strong></div>
      </nav>
      <div style="flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-8); padding: var(--sp-4)">
        <div v-for="r in ROWS" :key="r.text" class="mi-bubble" :style="{ alignSelf: r.out ? 'flex-end' : 'flex-start', background: r.out ? 'var(--msg-out-bg)' : 'var(--msg-in-bg)', borderColor: r.out ? 'var(--msg-out-bd)' : 'var(--msg-in-bd)', borderRadius: 'var(--r-lg)' }">
          <span style="color: var(--text-muted); font-size: var(--fs-small)"><b style="color: var(--text)">{{ r.from }}</b> {{ r.perf }} <b style="color: var(--text)">{{ r.to }}</b></span>
          <div style="display: flex; align-items: center; gap: var(--sp-16)">
            <EntityChip type="belief" :label="r.text" static />
            <span style="margin-left: auto; color: var(--text-muted); font-size: var(--fs-small); display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="cycle" />{{ r.cycle }}</span>
          </div>
        </div>
      </div>
    </div>
  </PreviewPanel>
</template>
