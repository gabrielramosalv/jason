import { describe, expect, it } from 'vitest'
import { findInFile, lookupSnippet, sourceLabel } from './source-ref'

const leader = { path: 'C:/mas/leader.asl', content: '+bid(Gold,D,Ag)\n  :  .count(bid(Gold,_,_),3)\n  <- .abolish(bid(Gold,_,_)).\n\n+other : true <- .print(ok).\n' }
const minerA = { path: 'miner.asl', content: '+!go <- .print(ok).\n' }
const minerB = { path: 'miner.asl', content: '+!go <- .print(ok).\n' }

describe('source-ref', () => {
  it('formata o rótulo com arquivo e linhas', () => {
    expect(sourceLabel('leader.asl', 55, 58)).toBe('leader.asl:55–58')
    expect(sourceLabel('leader.asl', 55, 55)).toBe('leader.asl:55')
    expect(sourceLabel(null, 63, 67)).toBe('lines 63–67')
    expect(sourceLabel(null, 12, 12)).toBe('line 12')
  })

  it('acha o trecho ignorando espaços e indica as linhas', () => {
    expect(findInFile(leader, '.count( bid(Gold,_,_), 3 )')).toEqual([{ from: 2, to: 2 }])
    expect(findInFile(leader, '.count(bid(Gold,_,_),3) <- .abolish')).toEqual([{ from: 2, to: 3 }])
    expect(findInFile(leader, '.x')).toEqual([])
    expect(findInFile(leader, '.nothere(1)')).toEqual([])
  })

  it('devolve nulo quando o trecho não está no fonte dos agentes', () => {
    const sources = new Map([['leader', [leader]]])
    expect(lookupSnippet(sources, ['leader'], '.count(bid(Gold,_,_),3)', { file: null, from: null, to: null })).toEqual({ agent: 'leader', file: 'leader.asl', from: 2, to: 2 })
    expect(lookupSnippet(sources, ['leader'], '.nothere(1)', { file: null, from: null, to: null })).toBeNull()
    expect(lookupSnippet(sources, [], '.count(bid(Gold,_,_),3)', { file: null, from: null, to: null })).toBeNull()
  })

  it('conta uma vez o trecho que agentes diferentes compartilham no mesmo arquivo', () => {
    const sources = new Map([['miner1', [minerA]], ['miner2', [minerB]]])
    expect(lookupSnippet(sources, ['miner1', 'miner2'], '.print(ok)', { file: null, from: null, to: null })).toEqual({ agent: 'miner1', file: 'miner.asl', from: 1, to: 1 })
  })

  it('em mais de um lugar, prefere o arquivo e as linhas que a resposta já citou', () => {
    const twice = { path: 'a.asl', content: '+a <- .print(ok).\n+b <- .print(ok).\n' }
    const sources = new Map([['x', [twice]]])
    expect(lookupSnippet(sources, ['x'], '.print(ok)', { file: null, from: null, to: null })?.from).toBe(1)
    expect(lookupSnippet(sources, ['x'], '.print(ok)', { file: 'a.asl', from: 2, to: 2 })?.from).toBe(2)
  })
})
