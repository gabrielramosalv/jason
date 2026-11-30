import { selectionKey } from './reasoning-graph'
import type { PhaseName } from '../types/reasoning.types'
import type { GraphChipNode, GraphNode, GraphStepNode, ReasoningGraph } from './reasoning-graph'

export interface NodePosition {
  x: number
  y: number
  /** A causa que pendura o chip na própria coluna (a linha dela é um braço do tronco do chip, não um colchete). */
  parent?: string | null
  /** A linha do chip dentro da coluna (0 é o de cima). */
  row?: number
  /** A coluna do nó: a posição da etapa no ciclo (o próprio nó, se for etapa; senão a etapa onde a entidade agiu). */
  column: number
}

/** Onde as linhas dos chips penduram: o tronco sai da etapa a esta distância da borda esquerda. */
export const TRUNK = 14
const GAP = 120
/** O quanto cada colchete de causa da mesma coluna avança mais para a direita que o anterior. */
export const LANE = 28
const CHIP_TOP = 56
const CHIP_STEP = 34

/** A coluna de um chip é a etapa da última ação que a entidade recebeu; sem ação, a etapa onde ela apareceu. */
const stepOf = (n: GraphChipNode) => `step:${selectionKey((n.last ?? n.first).step)}`

/** O lado e a pista de um colchete: quem está embaixo e age sobre um de cima sai pela esquerda; senão pela direita. */
export interface Bracket {
  side: 'left' | 'right'
  lane: number
}

/**
 * Os colchetes (ligações de chip a chip na mesma coluna). Cada par avança mais para fora que o anterior do mesmo lado,
 * para as linhas não se sobreporem.
 */
export function bracketLanes(graph: ReasoningGraph, columnOf: (id: string) => number | undefined, rowOf: (id: string) => number | undefined): Map<string, Bracket> {
  const out = new Map<string, Bracket>()
  const used = new Map<string, number>()
  for (const e of graph.edges) {
    if (e.source.startsWith('step:') || e.target.startsWith('step:')) continue
    const c = columnOf(e.source)
    if (c === undefined || c !== columnOf(e.target)) continue
    const pair = `${e.source}>${e.target}`
    if (out.has(pair)) continue
    const side = (rowOf(e.source) ?? 0) > (rowOf(e.target) ?? 0) ? 'left' : 'right'
    const key = `${c}:${side}`
    const lane = used.get(key) ?? 0
    used.set(key, lane + 1)
    out.set(pair, { side, lane })
  }
  return out
}

/**
 * A ordem dentro de uma coluna é a ordem em que as coisas aconteceram na etapa (a sequência do Mind), com o escolhido primeiro e a causa antes do que ela criou.
 * Todos ficam no mesmo nível: quem causou quem aparece nos colchetes, não na posição.
 */
function arrange(chips: GraphChipNode[], graph: ReasoningGraph): { node: GraphChipNode; depth: number; parent: string | null }[] {
  // quem age sobre outros vale pelo momento da primeira coisa que fez (e vem antes do que criou), não pelo que aconteceu com ele depois
  const acted = new Map<string, number>()
  for (const e of graph.edges) {
    if (e.role !== 'cause' && !(e.role === 'subject' && !e.target.startsWith('step:'))) continue
    acted.set(e.source, Math.min(acted.get(e.source) ?? Infinity, e.order - 0.5))
  }
  const when = (n: GraphChipNode) => Math.min(n.order, acted.get(n.id) ?? Infinity)
  const ordered = chips.map((node, i) => ({ node, i })).sort((a, b) => Number(b.node.chip.chosen) - Number(a.node.chip.chosen) || when(a.node) - when(b.node) || a.i - b.i)
  return ordered.map(({ node }) => ({ node, depth: 0, parent: null }))
}

/**
 * Posiciona o grafo em colunas, uma por etapa do ciclo, da esquerda para a direita (o tempo corre nesse sentido):
 * - a etapa fica no alto da coluna, e a ordem entre as etapas é a linha reta de uma pílula à seguinte;
 * - o que aconteceu naquela etapa (escolhido, criado, mudado, removido) pende abaixo dela, na ordem em que apareceu,
 *   recuado o bastante para os ícones dos verbos caberem no braço que sai do tronco.
 */
export function layoutGraph(graph: ReasoningGraph): Map<string, NodePosition> {
  const steps = graph.nodes.filter((n) => n.kind === 'step').sort((a, b) => a.order - b.order)
  const columnOfStep = new Map(steps.map((s, i) => [s.id, i]))
  const columnOf = (n: GraphNode) => (n.kind === 'step' ? columnOfStep.get(n.id) : n.kind === 'more' ? columnOfStep.get(n.stepId) : columnOfStep.get(stepOf(n))) ?? 0
  const column = new Map(graph.nodes.map((n) => [n.id, columnOf(n)]))

  /** A etapa e o chip têm o mesmo padding, então os ícones já se alinham. */
  const indent = 0

  const columns = steps.map(() => [] as GraphChipNode[])
  for (const n of graph.nodes) if (n.kind === 'chip') (columns[column.get(n.id) ?? 0] ?? columns[0])?.push(n)
  const arranged = columns.map((chips) => arrange(chips, graph))
  const rowOf = new Map<string, number>()
  arranged.forEach((rows) => rows.forEach(({ node }, row) => rowOf.set(node.id, row)))
  const lanes = bracketLanes(graph, (id) => column.get(id), (id) => rowOf.get(id))
  /** Quantas pistas há de cada lado de cada coluna. */
  const count = (c: number, side: Bracket['side']) => new Set([...lanes].filter(([pair, b]) => b.side === side && column.get(pair.slice(0, pair.indexOf('>'))) === c).map(([pair]) => pair)).size
  const out = new Map<string, NodePosition>()
  let x = 0
  steps.forEach((step, c) => {
    // os colchetes da esquerda avançam sobre o espaço antes da coluna
    x += count(c, 'left') * LANE
    const rows = arranged[c]!
    out.set(step.id, { x, y: 0, column: c })
    rows.forEach(({ node, depth, parent }, row) => out.set(node.id, { x: x + indent * (depth + 1), y: CHIP_TOP + row * CHIP_STEP, column: c, parent, row }))
    // o "Show more" fecha a coluna
    const more = graph.nodes.find((n) => n.kind === 'more' && n.stepId === step.id)
    if (more) out.set(more.id, { x: x + indent, y: CHIP_TOP + rows.length * CHIP_STEP, column: c, row: rows.length })
    x += Math.max(step.width, more?.width ?? 0, ...rows.map(({ node, depth }) => indent * (depth + 1) + node.width), 0) + GAP + Math.max(0, count(c, 'right') - 1) * LANE
  })
  return out
}

/** A faixa de uma fase (Sense, Deliberate, Act): as colunas seguidas da mesma fase, com um divisor tracejado entre uma faixa e a seguinte. */
export interface PhaseBand {
  id: string
  phase: PhaseName
  x: number
  y: number
  width: number
  height: number
  /** A primeira faixa abre com um divisor e a última fecha com outro: uma fase sozinha fica entre dois. */
  last: boolean
}

const BAND_TOP = -76
const BAND_PAD = GAP / 2

export function phaseBands(graph: ReasoningGraph, positions: ReadonlyMap<string, NodePosition>): PhaseBand[] {
  const steps = graph.nodes.filter((n): n is GraphStepNode => n.kind === 'step').sort((a, b) => a.order - b.order)
  if (!steps.length) return []
  const widthOf = new Map(graph.nodes.map((n) => [n.id, n.width]))
  const bottom = Math.max(...graph.nodes.map((n) => (positions.get(n.id)?.y ?? 0) + n.height)) + 48
  const groups: { phase: PhaseName; columns: number[] }[] = []
  for (const step of steps) {
    const column = positions.get(step.id)?.column ?? 0
    const last = groups[groups.length - 1]
    if (last?.phase === step.phase) last.columns.push(column)
    else groups.push({ phase: step.phase, columns: [column] })
  }
  const extent = (columns: number[]) => {
    const own = graph.nodes.filter((n) => columns.includes(positions.get(n.id)?.column ?? -1))
    return { left: Math.min(...own.map((n) => positions.get(n.id)!.x)), right: Math.max(...own.map((n) => positions.get(n.id)!.x + (widthOf.get(n.id) ?? 0))) }
  }
  const spans = groups.map((g) => extent(g.columns))
  return groups.map((g, i) => {
    // as faixas se encontram no meio do espaço entre as colunas
    const left = i === 0 ? spans[i]!.left - BAND_PAD : (spans[i - 1]!.right + spans[i]!.left) / 2
    const right = i === groups.length - 1 ? spans[i]!.right + BAND_PAD : (spans[i]!.right + spans[i + 1]!.left) / 2
    return { id: `phase:${i}`, phase: g.phase, x: Math.round(left), y: BAND_TOP, width: Math.round(right - left), height: Math.round(bottom - BAND_TOP), last: i === groups.length - 1 }
  })
}
