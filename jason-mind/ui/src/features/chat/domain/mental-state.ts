import type { AgentEvent, AgentState, Belief, IntendedMeans, Intention, IntentionLevel, Plan } from '@/features/inspector/types/state.types'

/**
 * Formato "Mind State v1": o estado mental de um agente em Markdown, o contrato do que o chat entrega ao LLM.
 * A ordem das seções é fixa (cabeçalho, Resumo, Crenças, Intenções, Eventos pendentes), a origem de cada crença
 * vem em palavras e o que o Mind Inspector já sabe (esperas, laços de falha) vai pronto no Resumo, para o modelo
 * não ter de deduzir. O guia de leitura que o modelo recebe está em `harness/03-state-format.md`.
 */

const MAX_BELIEFS_PER_GROUP = 60
const MAX_EVENTS = 30
const MAX_INTENTIONS = 8
const MAX_PLAN_DEEDS = 25

export interface MentalStateInput {
  state: AgentState
  /** Biblioteca de planos do agente, para mostrar o plano do topo de cada intenção. */
  plans?: Plan[]
}

/** Remove os sufixos de variável (`_274`) e as anotações, para comparar gatilhos que só diferem no que é gerado. */
export function triggerShape(trigger: string): string {
  return stripAnnotations(trigger).replace(/_\d+/g, '_')
}

/** O gatilho sem o bloco final de anotações `[...]`. */
export function stripAnnotations(trigger: string): string {
  const open = firstTopLevelBracket(trigger)
  return open < 0 ? trigger : trigger.slice(0, open)
}

function firstTopLevelBracket(text: string): number {
  let depth = 0
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"' && text[i - 1] !== '\\') quoted = !quoted
    if (quoted) continue
    if (c === '(') depth++
    else if (c === ')') depth--
    else if (c === '[' && depth === 0) return i
  }
  return -1
}

/** Lê uma anotação `nome(...)` do gatilho, com parênteses balanceados; nulo se não houver. */
export function annotation(trigger: string, name: string): string | null {
  const start = trigger.indexOf(`${name}(`)
  if (start < 0) return null
  let depth = 0
  for (let i = start + name.length; i < trigger.length; i++) {
    if (trigger[i] === '(') depth++
    else if (trigger[i] === ')' && --depth === 0) return trigger.slice(start + name.length + 1, i)
  }
  return null
}

/** Origem de uma crença: `percept`, `self` ou o nome de outro agente; a primeira anotação `source(...)`. */
function sourceOf(belief: Belief): string {
  for (const a of belief.annotations) {
    const m = /^source\((.+)\)$/.exec(a)
    if (m) return m[1]!
  }
  return 'desconhecida'
}

interface Counted {
  text: string
  times: number
}

function countedLines(items: string[]): Counted[] {
  const map = new Map<string, number>()
  for (const t of items) map.set(t, (map.get(t) ?? 0) + 1)
  return [...map].map(([text, times]) => ({ text, times }))
}

function bullets(lines: Counted[], limit = MAX_BELIEFS_PER_GROUP): string[] {
  const out = lines.slice(0, limit).map((l) => `- \`${l.text}\`${l.times > 1 ? ` ×${l.times}` : ''}`)
  if (lines.length > limit) out.push(`- … e mais ${lines.length - limit}`)
  return out
}

/** Os quatro grupos de crenças, sem as regras internas ocultas pelo Mind. */
export function groupBeliefs(beliefs: Belief[]) {
  const visible = beliefs.filter((b) => !b.annotations.includes('hide_in_mind_inspector'))
  const percepts: string[] = []
  const rules: string[] = []
  const notes: string[] = []
  const told = new Map<string, string[]>()
  for (const b of visible) {
    if (b.categories.includes('rule')) rules.push(b.content)
    else if (b.categories.includes('environment')) percepts.push(b.content)
    else if (b.categories.includes('message')) {
      const who = sourceOf(b)
      told.set(who, [...(told.get(who) ?? []), b.content])
    } else notes.push(b.content)
  }
  return { percepts, told, notes, rules, total: visible.length }
}

/** Uma entrada da pilha de uma intenção, para a colapsar sem perder o que importa. */
interface StackRun {
  /** Níveis (índices 0-based) cobertos por esta linha. */
  from: number
  to: number
  /** Gatilhos do bloco que se repete (um ou mais níveis). */
  block: IntentionLevel[]
  /** Quantas vezes o bloco aparece seguido; 1 se não houve repetição. */
  times: number
}

/** Colapsa repetições seguidas de blocos de 1 a 3 níveis (o laço `+!g` / `-!g` de falha e nova tentativa). */
export function collapseStack(levels: IntentionLevel[]): StackRun[] {
  const shape = levels.map((l) => `${l.kind}|${triggerShape(l.trigger)}`)
  const runs: StackRun[] = []
  let i = 0
  while (i < levels.length) {
    let best: { p: number; times: number } | null = null
    for (let p = 1; p <= 3 && i + p <= levels.length; p++) {
      let times = 1
      while (i + (times + 1) * p <= levels.length && shape.slice(i + times * p, i + (times + 1) * p).join('\n') === shape.slice(i, i + p).join('\n')) times++
      if (times >= 3 && (!best || times * p > best.times * best.p)) best = { p, times }
    }
    if (best) {
      runs.push({ from: i, to: i + best.p * best.times - 1, block: levels.slice(i, i + best.p), times: best.times })
      i += best.p * best.times
    } else {
      runs.push({ from: i, to: i, block: [levels[i]!], times: 1 })
      i++
    }
  }
  return runs
}

function eventLabel(e: AgentEvent): string {
  return `${e.trigger}`
}

function planBlock(plan: Plan, im: IntendedMeans): string[] {
  const out: string[] = []
  out.push(`  Plano do topo (${plan.id}): \`${plan.label}\``)
  if (plan.context.length) out.push(`  Contexto do plano: \`${plan.context.join(' & ')}\``)
  const body = plan.body.slice(0, MAX_PLAN_DEEDS)
  body.forEach((d, i) => {
    const mark = im.currentDeed === i ? '  ◀ deed atual' : ''
    out.push(`    ${i + 1}. \`${d.content}\` (linha ${d.line})${mark}`)
  })
  if (plan.body.length > body.length) out.push(`    … e mais ${plan.body.length - body.length} deeds`)
  return out
}

interface IntentionFacts {
  intention: Intention
  runs: StackRun[]
  loop: StackRun | null
  top: IntentionLevel | undefined
  topIm: IntendedMeans | undefined
  waitingEventPending: boolean | null
}

function factsOf(state: AgentState, intention: Intention): IntentionFacts {
  const runs = collapseStack(intention.levels)
  const loop = runs.filter((r) => r.times >= 3).sort((a, b) => b.times * b.block.length - a.times * a.block.length)[0] ?? null
  const top = intention.levels[intention.levels.length - 1]
  const topIm = top ? state.intendedMeans?.find((m) => m.id === top.intendedMeansId) : undefined
  let waitingEventPending: boolean | null = null
  if (intention.waitingOn?.type === 'event') waitingEventPending = state.events ? state.events.some((e) => e.id === intention.waitingOn!.id) : null
  return { intention, runs, loop, top, topIm, waitingEventPending }
}

function summaryLines(state: AgentState, facts: IntentionFacts[], groups: ReturnType<typeof groupBeliefs>): string[] {
  const out: string[] = []
  const told = [...groups.told.values()].reduce((n, l) => n + l.length, 0)
  out.push(`- Crenças visíveis: ${groups.total} (${groups.percepts.length} percebidas do ambiente, ${told} ditas por outros agentes, ${groups.notes.length} notas mentais próprias, ${groups.rules.length} regras próprias).`)
  if (state.intentions) {
    if (!facts.length) out.push('- Nenhuma intenção ativa neste ciclo.')
    for (const f of facts) {
      const i = f.intention
      const root = i.levels[0] ? stripAnnotations(i.levels[0].trigger) : '(vazia)'
      let line = `- Intenção \`${i.id}\`: estado ${i.state}, objetivo raiz \`${root}\`, ${i.levels.length} níveis na pilha, ${i.executedInCycle ? 'executou' : 'não executou'} um passo neste ciclo.`
      if (i.waitingOn) {
        if (i.waitingOn.type === 'event') {
          line += ` Está dentro do evento \`${i.waitingOn.id}\` (\`${i.waitingOn.label}\`), que ela mesma disparou; fica parada até o interpretador escolher o plano para esse evento`
          if (f.waitingEventPending !== null) line += f.waitingEventPending ? ' (o evento ainda está na fila de eventos pendentes).' : ' (o evento NÃO está mais na fila de eventos pendentes).'
          else line += '.'
        } else if (i.waitingOn.type === 'action') {
          line += ` Espera o retorno da ação externa \`${i.waitingOn.label}\` (\`${i.waitingOn.id}\`).`
        } else {
          line += ` Espera o ${i.waitingOn.type} \`${i.waitingOn.id}\` (\`${i.waitingOn.label}\`).`
        }
      }
      out.push(line)
      if (f.loop && f.top) {
        const fail = annotation(f.top.trigger, 'code')
        const err = annotation(f.top.trigger, 'error')
        const blockText = f.loop.block.map((l) => `\`${triggerShape(l.trigger)}\``).join(' / ')
        out.push(`  - Laço de falha e nova tentativa: o bloco ${blockText} se repete ${f.loop.times} vezes seguidas na pilha.${fail ? ` Última falha: \`${fail}\`${err ? `, erro \`${err}\`` : ''}.` : ''}`)
      }
    }
  }
  if (state.events) out.push(`- Eventos pendentes: ${state.events.length}.`)
  return out
}

/** Monta o documento "Mind State v1" do agente no ciclo do `state`. */
export function buildMentalStateDocument({ state, plans = [] }: MentalStateInput): string {
  const groups = groupBeliefs(state.beliefs ?? [])
  const intentions = (state.intentions ?? []).slice(0, MAX_INTENTIONS)
  const facts = intentions.map((i) => factsOf(state, i))
  const L: string[] = []

  L.push(`# ESTADO MENTAL (Mind State v1)`)
  L.push(`Agente: **${state.agent}** · ciclo mostrado: **${state.cycle}** · histórico disponível: ciclos ${state.oldestCycle} a ${state.newestCycle}${state.clamped ? ' (o ciclo pedido foi ajustado ao disponível)' : ''}.`)
  L.push('')
  L.push('## Resumo')
  L.push(...summaryLines(state, facts, groups))

  if (state.beliefs) {
    L.push('')
    L.push('## Crenças')
    if (groups.percepts.length) {
      L.push('### Percebidas do ambiente (origem `percept`)')
      L.push(...bullets(countedLines(groups.percepts)))
    }
    for (const [who, list] of groups.told) {
      L.push(`### Ditas por outro agente: \`${who}\``)
      L.push(...bullets(countedLines(list)))
    }
    if (groups.notes.length) {
      L.push('### Notas mentais próprias (origem `self`)')
      L.push(...bullets(countedLines(groups.notes)))
    }
    if (groups.rules.length) {
      L.push('### Regras próprias')
      L.push(...bullets(countedLines(groups.rules)))
    }
    if (!groups.total) L.push('Nenhuma crença visível.')
  }

  if (state.intentions) {
    L.push('')
    L.push('## Intenções')
    if (!facts.length) L.push('Nenhuma intenção ativa.')
    const shownPlans = new Set<string>()
    for (const f of facts) {
      const i = f.intention
      L.push(`### Intenção \`${i.id}\` — ${i.state}${i.change === 'new' ? ' (nasceu neste ciclo)' : i.change === 'removed' ? ' (terminou neste ciclo)' : ''}`)
      L.push('Pilha de objetivos, do primeiro ao mais recente:')
      for (const r of f.runs) {
        const n = r.from === r.to ? `${r.from + 1}` : `${r.from + 1}–${r.to + 1}`
        if (r.times > 1) {
          L.push(`  ${n}. ↻ repetido ${r.times} vezes: ${r.block.map((l) => `[${l.kind}] \`${triggerShape(l.trigger)}\``).join(' → ')}`)
        } else {
          const l = r.block[0]!
          L.push(`  ${n}. [${l.kind}] \`${stripAnnotations(l.trigger)}\``)
        }
      }
      if (f.top && i.levels.length > 1) L.push(`Nível mais recente (${i.levels.length}): \`${f.top.trigger}\``)
      if (f.topIm) {
        if (f.topIm.bindings.length) L.push(`Variáveis ligadas no nível do topo: ${f.topIm.bindings.map((b) => `${b.name}=${b.value}`).join(', ')}`)
        const plan = plans.find((p) => p.id === f.topIm!.planId)
        if (plan && !shownPlans.has(plan.id)) {
          shownPlans.add(plan.id)
          L.push(...planBlock(plan, f.topIm))
        }
      }
    }
  }

  if (state.events) {
    L.push('')
    L.push('## Eventos pendentes')
    if (!state.events.length) L.push('Nenhum evento pendente.')
    for (const e of state.events.slice(0, MAX_EVENTS)) L.push(`- \`${e.id}\` \`${eventLabel(e)}\` (${e.place}, ${e.state}${e.atomic ? ', atômico' : ''})`)
    if (state.events.length > MAX_EVENTS) L.push(`- … e mais ${state.events.length - MAX_EVENTS}`)
  }

  return L.join('\n')
}
