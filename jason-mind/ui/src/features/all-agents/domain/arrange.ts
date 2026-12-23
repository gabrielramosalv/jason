
export interface Talk {
  sender: string
  receiver: string
  performative: string
}

export interface Pair {
  a: string
  b: string
  count: number
}

/** Quantas mensagens cada par de agentes trocou; com `performative`, só as dela contam. */
export function pairCounts(messages: readonly Talk[], performative = ''): Pair[] {
  const counts = new Map<string, Pair>()
  for (const m of messages) {
    if (m.sender === m.receiver || (performative && m.performative !== performative)) continue
    const [a, b] = [m.sender, m.receiver].sort() as [string, string]
    const pair = counts.get(`${a}|${b}`) ?? { a, b, count: 0 }
    pair.count++
    counts.set(`${a}|${b}`, pair)
  }
  return [...counts.values()]
}

/** A distância que a mola de um par procura: quanto mais conversaram, mais perto. */
export function pairDistance(count: number, nearest: number, far: number): number {
  return nearest + (far - nearest) * Math.exp(-count / 14)
}
