/** Contas do "All agents" que só somam o que chegou, sem reler o histórico inteiro a cada atualização. */
import type { Activity } from '../services/activity.service'

export interface OpenGoal {
  content: string
  intention?: string | null
}

/** Aplica um início ou fim de goal principal sobre os que estão em andamento, por agente. */
export function foldGoal(open: Map<string, OpenGoal[]>, e: Activity) {
  const list = open.get(e.agent) ?? []
  if (e.kind === 'goal_started') list.push({ content: e.content, intention: e.entityId })
  else {
    let at = list.length - 1
    while (at >= 0 && (e.entityId ? list[at]!.intention !== e.entityId : list[at]!.content !== e.content)) at--
    if (at >= 0) list.splice(at, 1)
  }
  open.set(e.agent, list)
}

/** O mesmo para os subgoals, pela intenção que os liga ao goal principal. */
export function foldSubgoal(open: Map<string, string[]>, e: Activity) {
  const key = `${e.agent}|${e.entityId}`
  const list = open.get(key) ?? []
  if (e.kind === 'subgoal_started') list.push(e.content)
  else {
    const at = list.lastIndexOf(e.content)
    if (at >= 0) list.splice(at, 1)
  }
  if (list.length) open.set(key, list)
  else open.delete(key)
}

/**
 * Contagens do gráfico Activity em fatias de tempo de duração fixa. Quando o período não cabe mais nas fatias,
 * a duração dobra e elas se juntam em pares.
 */
export class ActivityBins {
  readonly size: number
  /** Primeira e última sequence somadas. */
  firstSequence = 0
  lastSequence = 0
  origin = 0
  width = 1
  /** Fatias em uso. */
  used = 1
  readonly series = new Map<string, number[]>()
  /** Mensagens cujo remetente ainda não era conhecido quando foram somadas. */
  private pending: Activity[] = []

  private readonly typeOf: (e: Activity) => string
  private readonly senderOf: (e: Activity) => string | undefined

  constructor(size: number, events: Activity[], typeOf: (e: Activity) => string, senderOf: (e: Activity) => string | undefined) {
    this.size = size
    this.typeOf = typeOf
    this.senderOf = senderOf
    const first = events[0]
    const last = events[events.length - 1]
    if (!first || !last) return
    this.firstSequence = first.sequence
    this.origin = first.timeMilliseconds
    this.width = Math.max(1, Math.ceil((last.timeMilliseconds - first.timeMilliseconds + 1) / size))
    this.append(events, 0)
  }

  /** Soma os eventos de `events` a partir do índice `from`. */
  append(events: Activity[], from: number) {
    this.retryPending()
    for (let i = from; i < events.length; i++) {
      const e = events[i]!
      const type = this.typeOf(e)
      const bin = this.binOf(e.timeMilliseconds)
      this.add('all', bin)
      this.add(`type:${type}`, bin)
      this.addAgent(e.agent, type, bin)
      if (e.kind === 'message') this.addSender(e, type, bin)
      this.lastSequence = e.sequence
    }
  }

  values(key: string): number[] {
    const values = this.series.get(key)
    return values ? values.slice(0, this.used) : new Array<number>(this.used).fill(0)
  }

  get span() {
    return this.used * this.width
  }

  private binOf(time: number) {
    let bin = Math.max(0, Math.floor((time - this.origin) / this.width))
    while (bin >= this.size) {
      this.halve()
      bin = Math.floor((time - this.origin) / this.width)
    }
    if (bin >= this.used) this.used = bin + 1
    return bin
  }

  private halve() {
    for (const values of this.series.values()) {
      for (let i = 0; i < this.size; i++) values[i] = (values[2 * i] ?? 0) + (values[2 * i + 1] ?? 0)
    }
    this.width *= 2
    this.used = Math.ceil(this.used / 2)
  }

  private add(key: string, bin: number) {
    let values = this.series.get(key)
    if (!values) {
      values = new Array<number>(this.size).fill(0)
      this.series.set(key, values)
    }
    values[bin]!++
  }

  private addAgent(agent: string, type: string, bin: number) {
    this.add(`agent:${agent}`, bin)
    this.add(`${agent}:${type}`, bin)
  }

  /** A mensagem conta para quem recebeu e para quem enviou. */
  private addSender(e: Activity, type: string, bin: number) {
    const sender = this.senderOf(e)
    if (sender === undefined) this.pending.push(e)
    else if (sender !== e.agent) this.addAgent(sender, type, bin)
  }

  private retryPending() {
    if (!this.pending.length) return
    const waiting = this.pending.slice(-500)
    this.pending = []
    for (const e of waiting) this.addSender(e, this.typeOf(e), this.binOf(e.timeMilliseconds))
  }
}
