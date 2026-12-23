import { describe, expect, it } from 'vitest'
import { gumPath, gumWidths } from './gum'

const gum = { from: { x: 0, y: 0 }, control: { x: 100, y: 0 }, to: { x: 200, y: 0 }, inset: 20, end: 12, middle: 2 }

const widthAt = (path: string, x: number) => {
  const ys = [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].filter((m) => Math.abs(Number(m[1]) - x) < 0.5).map((m) => Number(m[2]))
  return Math.max(...ys) - Math.min(...ys)
}

describe('gumPath', () => {
  it('é grossa junto aos agentes e fina no meio', () => {
    const path = gumPath(gum)
    expect(widthAt(path, 20)).toBeCloseTo(12)
    expect(widthAt(path, 100)).toBeCloseTo(2)
    expect(widthAt(path, 180)).toBeCloseTo(12)
  })

  it('no envio, sai bem fina e só engrossa na chegada', () => {
    const path = gumPath({ ...gum, arriving: true })
    expect(widthAt(path, 20)).toBeCloseTo(0.4, 1)
    expect(widthAt(path, 100)).toBeLessThan(2)
    expect(widthAt(path, 180)).toBeCloseTo(12)
  })

  it('o rastro que está sumindo termina em ponta', () => {
    const path = gumPath({ ...gum, arriving: true }, 0.5, 1)
    expect(widthAt(path, 100)).toBeCloseTo(0)
    expect(widthAt(path, 180)).toBeCloseTo(12)
  })

  it('engrossa conforme os agentes conversam, até um limite', () => {
    expect(gumWidths(10).end).toBeGreaterThan(gumWidths(1).end)
    expect(gumWidths(10).middle).toBeGreaterThan(gumWidths(1).middle)
    expect(gumWidths(1000)).toEqual({ end: 28, middle: 8 })
  })

  it('não desenha nada quando os agentes se sobrepõem ou o trecho fica dentro deles', () => {
    expect(gumPath({ ...gum, to: { x: 30, y: 0 } })).toBe('')
    expect(gumPath(gum, 0, 0.05)).toBe('')
  })
})
