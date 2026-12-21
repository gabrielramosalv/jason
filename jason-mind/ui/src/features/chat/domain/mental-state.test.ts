import { describe, expect, it } from 'vitest'
import type { AgentState, IntentionLevel } from '@/features/inspector/types/state.types'
import { buildMentalStateDocument, collapseStack, triggerShape } from './mental-state'
import { buildSystemMessage } from './harness'

const lv = (trigger: string, kind = 'subgoal'): IntentionLevel => ({ intendedMeansId: `im-${trigger}`, kind, trigger })

describe('collapseStack', () => {
  it('colapsa o laço +!g / -!g de falha e nova tentativa', () => {
    const levels = [lv('+!a', 'intention'), lv('+!n(1)'), ...Array.from({ length: 4 }, (_, i) => [lv('-!n(1)[code(f(_' + i + ')),error(action_failed)]'), lv('+!n(1)')]).flat()]
    const runs = collapseStack(levels)
    expect(runs.some((r) => r.times >= 3)).toBe(true)
    expect(runs.reduce((n, r) => n + (r.to - r.from + 1), 0)).toBe(levels.length)
  })
  it('ignora variáveis geradas ao comparar gatilhos', () => {
    expect(triggerShape('-!n(1)[code(f(_12))]')).toBe('-!n(1)')
  })
})

describe('buildMentalStateDocument', () => {
  const state: AgentState = {
    agent: 'miner1', cycle: 7, clamped: false, oldestCycle: 0, newestCycle: 9, sequenceEnd: 1,
    beliefs: [
      { id: 'b1', content: 'pos(1,0)', annotations: ['source(percept)'], categories: ['environment'], change: null },
      { id: 'b2', content: 'gold(2,2)', annotations: ['source(miner4)'], categories: ['message'], change: null },
      { id: 'b3', content: 'kqml::x', annotations: ['hide_in_mind_inspector', 'source(self)'], categories: ['rule'], change: null },
    ],
    intentions: [{ id: 'i1', state: 'WAITING_EVENT', executedInCycle: true, waitingOn: { type: 'event', id: 'e1', label: '+k' }, levels: [lv('+!a', 'intention')] }],
    intendedMeans: [],
    events: [{ id: 'e1', trigger: '+k', atomic: false, place: 'QUEUE', state: 'PENDING', change: null }],
  }
  it('separa a origem das crenças, esconde as ocultas e diz se o evento esperado está na fila', () => {
    const doc = buildMentalStateDocument({ state })
    expect(doc).toContain('Percebidas do ambiente')
    expect(doc).toContain('Ditas por outro agente: `miner4`')
    expect(doc).not.toContain('kqml::x')
    expect(doc).toContain('Está dentro do evento')
    expect(doc).toContain('o evento ainda está na fila de eventos pendentes')
  })
})

describe('harness', () => {
  it('inclui todos os arquivos do harness e o estado, nessa ordem', () => {
    const { system, parts } = buildSystemMessage('# ESTADO')
    expect(parts.map((p) => p.label)).toEqual(['01-role.md', '02-state-format.md', '03-jason-reference.md', '04-examples.md'])
    expect(system).toContain('Fundamente no estado enviado')
    expect(system.endsWith('# ESTADO')).toBe(true)
  })
})
