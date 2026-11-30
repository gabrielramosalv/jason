import { describe, expect, it } from 'vitest'
import { tokenizeLines } from './asl-tokens'

const kinds = (line: string) => tokenizeLines([line])[0]!.filter((t) => t.kind !== 'plain').map((t) => `${t.kind}:${t.text}`)

describe('tokenizeLines (esquema do code-mas2j)', () => {
  it('colore gatilhos, contexto e corpo de um plano', () => {
    const t = kinds('+order[source(Client)] : size(S) & S > 1 <-')
    expect(t[0]).toBe('belief:+order')
    expect(t).toEqual(expect.arrayContaining(['type:source', 'variable:Client', 'keyword::', 'keyword:<-']))
  })

  it('separa objetivos, testes, ações internas, rótulos e palavras de controle', () => {
    expect(kinds('+!orderFood')).toEqual(['function:+!orderFood'])
    expect(kinds('-!goal')).toEqual(['function:-!goal'])
    expect(kinds('  .print("oi")')).toEqual(['action:.print', 'string:"oi"'])
    expect(kinds('@plan1')).toEqual(['label:@plan1'])
    expect(kinds('  if (X) { }')).toContain('control:if')
    expect(kinds('A div B mod C')).toEqual(expect.arrayContaining(['operator:div', 'operator:mod']))
    expect(kinds('// nota')).toEqual(['comment:// nota'])
  })

  it('leva o comentário de bloco por várias linhas', () => {
    const t = tokenizeLines(['a /* abre', 'no meio', 'fecha */ b'])
    expect(t[1]).toEqual([{ text: 'no meio', kind: 'comment' }])
    expect(t[2]![0]).toEqual({ text: 'fecha */', kind: 'comment' })
  })
})
