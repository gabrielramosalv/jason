import { describe, expect, it } from 'vitest'
import { pairCounts, pairDistance } from './arrange'

const talk = (sender: string, receiver: string, performative: string) => ({ sender, receiver, performative })

describe('pairCounts', () => {
  const messages = [talk('a', 'b', 'tell'), talk('b', 'a', 'achieve'), talk('a', 'c', 'tell'), talk('a', 'a', 'tell')]

  it('soma os dois sentidos e ignora a mensagem para si mesmo', () => {
    expect(pairCounts(messages)).toEqual([
      { a: 'a', b: 'b', count: 2 },
      { a: 'a', b: 'c', count: 1 },
    ])
  })

  it('conta só a performativa escolhida', () => {
    expect(pairCounts(messages, 'achieve')).toEqual([{ a: 'a', b: 'b', count: 1 }])
  })
})

describe('pairDistance', () => {
  it('quem mais conversa fica mais perto, sem passar do mínimo', () => {
    expect(pairDistance(20, 100, 300)).toBeLessThan(pairDistance(1, 100, 300))
    expect(pairDistance(1000, 100, 300)).toBeCloseTo(100)
  })
})
