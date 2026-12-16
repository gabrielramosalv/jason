import { describe, expect, it } from 'vitest'
import { flowText } from './flow-text'
import { buildGraph } from './reasoning-graph'
import type { ReasoningStep } from '../types/reasoning.types'

const base = { iteration: 0, ordinal: 1, searchMethod: null, created: [], changed: [], removed: [], effects: [] }
const label = '+!go'

describe('flowText', () => {
  it('a escolha de um evento usa a frase do Life cycle e mostra o chip dele', () => {
    const step: ReasoningStep = { ...base, step: 'SELECT_EVENT', phase: 'DELIBERATE', inputs: [{ type: 'event', id: 'e1', label, chosen: true, rule: null, terms: null }] }
    const graph = buildGraph([step], undefined)
    const edge = graph.edges.find((e) => e.role === 'chosen')!
    const out = flowText(edge, undefined, graph.nodes)
    expect(out.text).toBe('Selected to be handled')
    expect(out.rows.map((r) => r.id)).toEqual(['e1'])
  })

  it('um evento que gera uma intenção usa a frase do efeito, com "generated" e "by"', () => {
    const step: ReasoningStep = {
      ...base,
      step: 'ADD_INTENDED_MEANS',
      phase: 'DELIBERATE',
      inputs: [],
      created: [{ type: 'intention', id: 'i1', label, sequence: 2 }],
      removed: [{ type: 'event', id: 'e1', label, sequence: 3 }],
      effects: [{ kind: 'GENERATES', by: 'e1', entity: { type: 'intention', id: 'i1', label }, sequence: 2 }],
    }
    // o evento já apareceu no Select event: é assim que o Push intended means o reconhece como quem causou
    const selectEvent: ReasoningStep = { ...base, step: 'SELECT_EVENT', phase: 'DELIBERATE', inputs: [{ type: 'event', id: 'e1', label, chosen: true, rule: null, terms: null }] }
    const graph = buildGraph([selectEvent, step], undefined)
    const edge = graph.edges.find((e) => e.role === 'cause')!
    const out = flowText(edge, undefined, graph.nodes)
    expect(out.text).toBe('Started a new intention')
    expect(out.rows.map((r) => `${r.verb}:${r.id}`)).toEqual(['generated:i1', 'by:e1'])
  })

  it('o evento removido pelo passo usa a frase de quando um plano foi escolhido', () => {
    const step: ReasoningStep = { ...base, step: 'ADD_INTENDED_MEANS', phase: 'DELIBERATE', inputs: [], removed: [{ type: 'event', id: 'e1', label, sequence: 3 }] }
    const graph = buildGraph([step], undefined)
    const edge = graph.edges.find((e) => e.badge?.icon === 'badge-removed')!
    expect(flowText(edge, undefined, graph.nodes).text).toBe('Handled: a plan was chosen for it')
  })
})
