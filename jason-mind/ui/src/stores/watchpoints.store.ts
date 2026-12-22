import { reactive, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { searchService } from '@/features/search/services/search.service'
import { useLayoutStore } from './layout.store'
import { useSessionStore } from './session.store'

const KEY = 'mind-ui.watchpoints'
/** O mais rápido que o Mind API é consultado por causa dos pontos de observação, mesmo com os agentes rodando rápido. */
const MIN_INTERVAL_MS = 1500
/** Quantos avisos ficam abertos ao mesmo tempo. */
const MAX_NOTICES = 4

/** Uma deed da linha marcada: o plano e a posição dela no corpo do plano. */
export interface WatchDeed {
  plan: string
  index: number
  content: string
}

/** Um ponto de observação (D-174): uma linha do Source code de um agente. */
export interface WatchPoint {
  agent: string
  path: string
  line: number
  deeds: WatchDeed[]
  /** O último ciclo em que a linha foi vista como corrente; só os posteriores avisam. */
  lastSeen: number
}

/** O aviso de que uma deed do ponto virou a corrente, com o ciclo para o qual a pessoa pode ir. */
export interface WatchNotice {
  key: string
  agent: string
  line: number
  content: string
  cycle: number
}

const keyOf = (agent: string, path: string, line: number) => `${agent}|${path}|${line}`

function load(): WatchPoint[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as WatchPoint[]
    return Array.isArray(raw) ? raw.filter((p) => p && typeof p.agent === 'string' && typeof p.line === 'number' && Array.isArray(p.deeds)) : []
  } catch {
    return []
  }
}

/**
 * Pontos de observação (D-174): quem depura marca uma linha do Source code; quando uma deed dela vira a corrente, a UI avisa
 * e oferece ir ao ciclo, sem saltar sozinha e sem parar o agente. A consulta é por agente, nos ciclos guardados, e não
 * depende do ciclo que a UI está mostrando.
 */
export const useWatchpointsStore = defineStore('watchpoints', () => {
  const session = useSessionStore()
  const layout = useLayoutStore()
  const points = reactive<WatchPoint[]>(load())
  const notices = ref<WatchNotice[]>([])
  watch(points, () => localStorage.setItem(KEY, JSON.stringify(points)), { deep: true })

  const has = (agent: string, path: string, line: number) => points.some((p) => keyOf(p.agent, p.path, p.line) === keyOf(agent, path, line))

  /** Marca ou desmarca a linha; ao marcar, só os ciclos de agora em diante avisam. */
  function toggle(agent: string, path: string, line: number, deeds: WatchDeed[]) {
    const at = points.findIndex((p) => keyOf(p.agent, p.path, p.line) === keyOf(agent, path, line))
    if (at >= 0) {
      points.splice(at, 1)
      notices.value = notices.value.filter((n) => n.key !== keyOf(agent, path, line))
      return
    }
    const newest = session.agents.find((a) => a.name === agent)?.newestCycle ?? 0
    points.push({ agent, path, line, deeds, lastSeen: newest })
  }

  function dismiss(key: string) {
    notices.value = notices.value.filter((n) => n.key !== key)
  }

  /** Vai ao ciclo avisado no agente dele, com o Reasoning à vista. */
  function goTo(notice: WatchNotice) {
    session.openAgentAt(notice.agent, notice.cycle)
    layout.show('reason')
    layout.activate('reason')
    dismiss(notice.key)
  }

  let busy = false
  let lastRun = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  async function check() {
    if (busy || !points.length) return
    busy = true
    lastRun = Date.now()
    try {
      for (const point of [...points]) {
        const summary = session.agents.find((a) => a.name === point.agent)
        if (!summary || summary.newestCycle == null) continue
        // o SMA recomeçou: os ciclos voltam a contar do começo
        if (summary.newestCycle < point.lastSeen) point.lastSeen = summary.newestCycle
        let newest = point.lastSeen
        let content = ''
        for (const deed of point.deeds) {
          const res = await searchService.deed(point.agent, deed.plan, deed.index)
          for (const hit of res.data?.hits ?? []) {
            if (hit.firstCycle > newest) {
              newest = hit.firstCycle
              content = deed.content
            }
          }
        }
        if (newest > point.lastSeen) {
          point.lastSeen = newest
          const key = keyOf(point.agent, point.path, point.line)
          notices.value = [...notices.value.filter((n) => n.key !== key), { key, agent: point.agent, line: point.line, content, cycle: newest }].slice(-MAX_NOTICES)
        }
      }
    } catch {
      /* a consulta é só um aviso: na próxima mudança de ciclo tenta de novo */
    } finally {
      busy = false
    }
  }

  /** Consulta quando algum agente anda de ciclo, no máximo uma vez por intervalo. */
  function schedule() {
    if (!points.length || timer) return
    const wait = Math.max(0, MIN_INTERVAL_MS - (Date.now() - lastRun))
    timer = setTimeout(() => {
      timer = undefined
      void check()
    }, wait)
  }
  watch(() => session.agents.map((a) => `${a.name}:${a.newestCycle}`).join('|'), schedule)
  watch(() => points.length, schedule)

  return { points, notices, has, toggle, dismiss, goTo }
})
