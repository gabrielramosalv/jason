import { describe, expect, it } from 'vitest'
import { groupRepeated } from './step-chip'

describe('groupRepeated', () => {
  it('junta os iguais, na ordem em que apareceram, com a contagem', () => {
    const proceed = { type: 'message', prefix: 'de santa', label: 'achieve(proceed)' }
    const chips = [proceed, { type: 'goal', label: '!start', suffix: 'started' }, proceed, { type: 'goal', label: '!start', suffix: 'achieved' }]

    expect(groupRepeated(chips).map((c) => [c.label, c.suffix])).toEqual([
      ['achieve(proceed) ×2', undefined],
      ['!start', 'started'],
      ['!start', 'achieved'],
    ])
  })
})
