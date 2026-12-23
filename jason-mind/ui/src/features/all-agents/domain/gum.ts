export interface Point {
  x: number
  y: number
}

export interface Gum {
  from: Point
  control: Point
  to: Point
  /** Distância do centro de cada agente em que a ligação começa. */
  inset: number
  /** Espessura junto aos agentes. */
  end: number
  /** Espessura no meio. */
  middle: number
  /** Mensagem sendo enviada: sai bem fina de `from` e só engrossa na chegada a `to`. */
  arriving?: boolean
}

/** Quanto mais mensagens o par trocou, mais grossa a ligação, até o limite que cabe dentro do agente. */
export function gumWidths(count: number) {
  const more = Math.max(0, count - 1)
  return { end: Math.min(28, 14 + more * 0.9), middle: Math.min(8, 1.5 + more * 0.35) }
}

const SAMPLES = 48
/** Comprimento, a partir de cada agente, em que a base se abre. */
const FLARE = 64
/** Espessura do rastro na saída de quem envia. */
const TIP = 0.4
/** Comprimento em que o rastro que está sumindo termina em ponta. */
const POINT = 48

/**
 * Contorno de uma ligação grossa junto aos agentes e fina no meio, ao longo de uma curva quadrática.
 * `start` e `stop`, de 0 a 1, desenham só um trecho dela.
 */
export function gumPath({ from, control, to, inset, end, middle, arriving }: Gum, start = 0, stop = 1): string {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  if (length <= inset * 2) return ''
  const first = inset / length
  const last = 1 - first
  const a = Math.max(start, first)
  const b = Math.min(stop, last)
  if (b <= a) return ''
  const span = length - inset * 2
  const flare = Math.min(FLARE, span / 2)
  const left: string[] = []
  const right: string[] = []
  for (let i = 0; i <= SAMPLES; i++) {
    const u = a + ((b - a) * i) / SAMPLES
    const x = (1 - u) ** 2 * from.x + 2 * (1 - u) * u * control.x + u ** 2 * to.x
    const y = (1 - u) ** 2 * from.y + 2 * (1 - u) * u * control.y + u ** 2 * to.y
    const dx = (1 - u) * (control.x - from.x) + u * (to.x - control.x)
    const dy = (1 - u) * (control.y - from.y) + u * (to.y - control.y)
    const norm = Math.hypot(dx, dy) || 1
    const nearest = (arriving ? last - u : Math.min(u - first, last - u)) * length
    const tip = Math.min(TIP, middle)
    const body = arriving ? tip + (middle - tip) * ((u - first) / (last - first)) : middle
    const pointed = arriving && start > first ? Math.min(1, ((u - a) * length) / POINT) : 1
    const half = ((body + (end - body) * Math.max(0, 1 - nearest / flare) ** 2.5) / 2) * pointed
    left.push(`${(x - (dy / norm) * half).toFixed(2)} ${(y + (dx / norm) * half).toFixed(2)}`)
    right.push(`${(x + (dy / norm) * half).toFixed(2)} ${(y - (dx / norm) * half).toFixed(2)}`)
  }
  return `M ${left.join(' L ')} L ${right.reverse().join(' L ')} Z`
}
