<script setup lang="ts">
import { performativeColors } from '@/features/messages/domain/performative'
import EntityChip from '@/shared/components/EntityChip.vue'
import { Icon } from '@/shared/ui'
import { AGENTS, agentColor } from './sample'

/** O "All agents": a barra do replay, os agentes com seus goals e logs, as mensagens, os chips recentes e as ferramentas. */
const RADIUS = 30
const ZOOM = ['fit', 'minimize', 'zoom-in'] as const
/** Na ordem e nas cores da barra real; os dois últimos começam desligados. */
const FILTERS = [
  { icon: 'filter-messages', color: 'var(--c-1d4f91)' },
  { icon: 'chip-goal', color: 'var(--c-b0306f)' },
  { icon: 'filter-environment', color: 'var(--c-0a6a0a)' },
  { icon: 'filter-notes', color: 'var(--c-0a6a0a)' },
  { icon: 'chip-action', color: 'var(--c-b42318)' },
  { icon: 'console', color: 'var(--c-1f2329)' },
  { icon: 'chip-intended-means', color: 'var(--c-8a8f99)', off: true },
  { icon: 'chip-event', color: 'var(--c-8a8f99)', off: true },
] as const
const RECENT = [
  { agent: 'miner1', cycle: 74211, action: 'do(left)' },
  { agent: 'miner2', cycle: 73926, action: 'do(right)' },
]
const trail = performativeColors('tell').fg

const at = (name: string) => AGENTS.find((a) => a.name === name)!
/** Uma mensagem é um arco de centro a centro (os agentes o cobrem nas pontas), mais forte do lado de quem recebe. */
const MESSAGES = [
  ['miner4', 'leader'],
  ['miner1', 'leader'],
  ['miner2', 'miner3'],
].map(([from, to]) => {
  const a = at(from!)
  const b = at(to!)
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  const bend = 36
  const cx = (a.x + b.x) / 2 + ((b.y - a.y) / length) * bend
  const cy = (a.y + b.y) / 2 - ((b.x - a.x) / length) * bend
  return { id: `mi-fbmsg-${from}-${to}`, a, b, d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}` }
})
</script>

<template>
  <div style="display: flex; flex-direction: column; width: 100%; height: 100%; overflow: hidden">
    <div style="display: flex; align-items: center; justify-content: center; gap: 18px; height: 30px; flex: 0 0 auto; border-bottom: 1px solid var(--bd-card)">
      <b style="margin-right: auto; padding-left: 10px">All agents</b><Icon name="first" /><Icon name="previous" /><Icon name="pause" /><Icon name="next" /><Icon name="last" /><span style="margin-left: auto; padding-right: 10px; display: inline-flex; align-items: center; gap: 4px"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M2.5 12a6 6 0 1 1 11 0" /><path d="M8 9.5l3-3" /><circle cx="8" cy="9.5" r="1" /></svg>1x</span>
    </div>
    <div style="position: relative; flex: 1 1 0; min-height: 0">
      <svg viewBox="0 8 640 362" style="position: absolute; inset: 0; width: 100%; height: 100%">
        <defs>
          <linearGradient v-for="m in MESSAGES" :id="m.id" :key="m.id" gradientUnits="userSpaceOnUse" :x1="m.a.x" :y1="m.a.y" :x2="m.b.x" :y2="m.b.y">
            <stop offset="0" :style="{ stopColor: trail, stopOpacity: 0 }" />
            <stop offset="1" :style="{ stopColor: trail, stopOpacity: 0.8 }" />
          </linearGradient>
        </defs>
        <path v-for="m in MESSAGES" :key="m.id" :d="m.d" fill="none" :stroke="`url(#${m.id})`" stroke-width="2.5" stroke-linecap="round" />
        <g v-for="a in AGENTS" :key="a.name" :transform="`translate(${a.x} ${a.y})`">
          <circle :r="RADIUS" :fill="agentColor(a.hue)" />
          <!-- o brilho da bolha -->
          <path d="M -26 -6 A 27 27 0 0 1 8 -26 A 40 40 0 0 0 -26 -6 Z" fill="var(--orb-hi)" opacity="0.28" />
          <circle cx="6" cy="10" r="16" fill="var(--orb-hi)" opacity="0.07" />
          <g :transform="`rotate(${a.gaze}) translate(13 0)`"><ellipse rx="6.5" ry="11" :fill="`hsl(${a.hue} 100% 98%)`" /></g>
          <circle v-if="a.goal" :r="RADIUS + 7" fill="none" stroke-width="2" stroke-dasharray="9 7" style="stroke: var(--c-b0306f)" />
          <text y="48" text-anchor="middle" style="fill: var(--c-1f2329); font-size: calc(12.5px * var(--font-scale, 1))">{{ a.name }}</text>
          <g v-if="a.goal" style="color: var(--c-b0306f)">
            <Icon name="chip-goal" x="-37" y="-44" />
            <text x="-41" y="-33" text-anchor="end" style="font-size: calc(11.5px * var(--font-scale, 1)); fill: currentColor; stroke: var(--bg-main); stroke-width: 4px; paint-order: stroke">{{ a.goal }} ×14</text>
          </g>
          <!-- as bolhas de log, a mais antiga mais fraca, acima e à direita -->
          <g v-if="a.log" transform="translate(14 -76)">
            <g opacity="0.45"><rect width="100" height="24" rx="6" style="fill: var(--bg-card); stroke: var(--bd-card)" /><text x="10" y="16" style="fill: var(--c-1f2329); font-size: calc(12px * var(--font-scale, 1))">in Q2 to 17×2</text></g>
            <g transform="translate(0 28)"><rect width="100" height="24" rx="6" style="fill: var(--bg-card); stroke: var(--bd-card)" /><text x="10" y="16" style="fill: var(--c-1f2329); font-size: calc(12px * var(--font-scale, 1)); font-weight: 500">{{ a.log }}</text></g>
          </g>
        </g>
      </svg>
      <div style="position: absolute; left: 10px; bottom: 8px; display: flex; flex-direction: column; gap: 4px; align-items: flex-start">
        <template v-for="r in RECENT" :key="r.agent">
          <span style="display: inline-flex; align-items: center; gap: 6px; color: var(--c-8a8f99)"><Icon name="agents" />{{ r.agent }} <Icon name="cycle" />{{ r.cycle }}</span>
          <EntityChip type="action" :label="r.action" icon static />
        </template>
      </div>
      <div style="position: absolute; right: 8px; bottom: 8px; display: flex; gap: 6px">
        <div class="mi-fbtools"><span v-for="z in ZOOM" :key="z" style="color: var(--c-8a8f99)"><Icon :name="z" /></span></div>
        <div class="mi-fbtools"><span v-for="f in FILTERS" :key="f.icon" :style="{ color: f.color, opacity: 'off' in f ? 0.45 : 1 }"><Icon :name="f.icon" /></span></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mi-fbtools {
  display: flex;
  gap: 14px;
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--bd-card);
}
</style>
