export interface Curve {
  name: string
  color: string
  d: string
  /** O detalhamento da linha, mostrado quando ela é expandida. */
  children?: Curve[]
}

/** Curva suave, num quadro de 1000 × 40, dos valores na escala de 0 a `top`. */
export function curvePath(values: number[], top: number) {
  return values
    .map((v, i) => ({ x: (i / Math.max(1, values.length - 1)) * 1000, y: 38 - (v / Math.max(1, top)) * 34 }))
    .reduce((d, p, i, points) => {
      if (i === 0) return `M ${p.x} ${p.y}`
      const before = points[i - 1]!
      const middle = (before.x + p.x) / 2
      return `${d} C ${middle} ${before.y} ${middle} ${p.y} ${p.x} ${p.y}`
    }, '')
}
