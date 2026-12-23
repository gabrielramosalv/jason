import { t } from '@/shared/i18n'
import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Leaf, PanelKey } from '@/features/layout/domain/dock-tree'
import { masService } from '@/features/agents/services/mas.service'
import type { AgentSummary, MasInfo } from '@/features/agents/types/mas.types'

/** Cursor da viagem no tempo do agente selecionado: o ciclo mostrado e o corte de sequência [D-128]. */
export interface ShownCycle {
  cycle: number
  sequenceEnd: number
  oldestCycle: number
  newestCycle: number
}

export const useSessionStore = defineStore('session', () => {
  const mas = ref<MasInfo | null>(null)
  const masEtag = ref<string | null>(null)
  const masError = ref<string | null>(null)
  const selectedAgent = ref<string | null>(null)
  /** Visão geral: só o Console, com todos os agentes. */
  /** Módulo "All agents": a visão do MAS inteiro, a inicial; a seta do agente aberto volta para ela. */
  const allAgents = ref(true)
  /** Agente em foco no "All agents", escolhido no canvas ou na barra de agentes. */
  const focused = ref<string | null>(null)
  /** Foca o agente; repetir o mesmo sai do foco. */
  function toggleFocus(name: string) {
    focused.value = focused.value === name ? null : name
  }
  /** Janelas do agente clicado no "All agents", separadas do layout da visão do agente; começam todas fechadas. */
  const agentWindows = ref<Leaf[]>([])
  const sidePanels = computed(() => Object.fromEntries(agentWindows.value.flatMap((l) => l.t ?? [l.k]).map((k) => [k, true])) as Partial<Record<PanelKey, boolean>>)
  function hideWindow(key: PanelKey) {
    agentWindows.value = agentWindows.value.flatMap((l) => {
      const t = (l.t ?? [l.k]).filter((x) => x !== key)
      if (!t.length) return []
      return [t.length === 1 ? { k: t[0]! } : { k: t.includes(l.k) ? l.k : t[0]!, t }]
    })
  }
  function toggleWindow(key: PanelKey) {
    if (sidePanels.value[key]) hideWindow(key)
    else agentWindows.value = [...agentWindows.value, { k: key }]
  }
  function activateWindow(key: PanelKey) {
    agentWindows.value = agentWindows.value.map((l) => (l.t?.includes(key) ? { ...l, k: key } : l))
  }
  /** Ciclo escolhido pelo usuário; nulo é o modo ao vivo (acompanha o mais novo). */
  const cycle = ref<number | null>(null)
  const shown = ref<ShownCycle | null>(null)

  const agents = computed<AgentSummary[]>(() => mas.value?.agents ?? [])
  const selected = computed(() => agents.value.find((a) => a.name === selectedAgent.value) ?? null)
  const isLive = computed(() => cycle.value === null)

  async function refreshMas() {
    try {
      const res = await masService.get(masEtag.value)
      masError.value = null
      if (res.notModified || !res.data) return
      mas.value = res.data
      masEtag.value = res.etag
      if (!selectedAgent.value || !res.data.agents.some((a) => a.name === selectedAgent.value)) {
        const first = res.data.agents[0]?.name ?? null
        if (first !== selectedAgent.value) selectAgent(first)
      }
      // a poda levou o ciclo escolhido embora: vai ao mais antigo que ainda existe
      const oldest = selected.value?.oldestCycle
      if (cycle.value !== null && oldest != null && cycle.value < oldest) cycle.value = oldest
    } catch (cause) {
      masError.value = cause instanceof Error ? cause.message : t('inspector.masFailure')
      throw cause
    }
  }

  /** Abre um agente (a ação do usuário): mostra o layout do agente. */
  function openAgent(name: string) {
    allAgents.value = false
    selectAgent(name)
  }
  function openAllAgents() {
    allAgents.value = true
  }
  function selectAgent(name: string | null) {
    if (name === selectedAgent.value) return
    selectedAgent.value = name
    cycle.value = null
    shown.value = null
  }

  function goToCycle(value: number) {
    const s = selected.value
    let target = Math.trunc(value)
    if (s?.oldestCycle != null) target = Math.max(s.oldestCycle, target)
    if (s?.newestCycle != null && target >= s.newestCycle) {
      cycle.value = null
      return
    }
    cycle.value = target
  }

  /**
   * Ciclo pedido junto com a troca de visão: a visão "All agents" zera o ciclo ao sair, e este pedido o devolve.
   * `cycle` nulo é o ao vivo.
   */
  const arrival = ref<{ cycle: number | null } | null>(null)
  /** Abre o agente já no ciclo pedido, vindo de qualquer visão (chat, Life cycle, mensagens, avisos). */
  function openAgentAt(name: string, target: number) {
    openAgent(name)
    goToCycle(target)
    const mine = { cycle: cycle.value }
    arrival.value = mine
    // só vale para a troca de visão que acontece agora; se ela não vier, o pedido não fica pendurado
    setTimeout(() => {
      if (arrival.value === mine) arrival.value = null
    }, 2000)
  }

  function goLive() {
    cycle.value = null
  }

  function step(delta: number) {
    const base = shown.value?.cycle ?? selected.value?.newestCycle
    if (base == null) return
    goToCycle(base + delta)
  }

  return { arrival, openAgentAt, mas, masError, agents, selected, selectedAgent, allAgents, focused, toggleFocus, sidePanels, agentWindows, hideWindow, toggleWindow, activateWindow, cycle, shown, isLive, refreshMas, openAgent, openAllAgents, selectAgent, goToCycle, goLive, step }
})
