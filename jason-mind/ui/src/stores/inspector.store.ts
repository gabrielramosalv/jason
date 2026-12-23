import { reactive, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import type { AgentState } from '@/features/inspector/types/state.types'

export type BeliefGroup = 'self' | 'msg' | 'env'

/** Estado de leitura compartilhado entre os painéis: o estado do ciclo, a seleção e as seções recolhidas. */
export const useInspectorStore = defineStore('inspector', () => {
  const state = shallowRef<AgentState | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const selectedIntentionId = ref<string | null>(null)
  /** O que a barra do Source code lista: os intended means (padrão) ou as intenções. */
  const sourceMode = ref<'intendedMeans' | 'intention'>('intendedMeans')
  const selectedIntendedMeansId = ref<string | null>(null)
  /** O trecho do código que uma citação do chat pediu para mostrar: o painel Source code rola até ele e o destaca. */
  const sourceFocus = ref<{ agent: string; path: string | null; from: number | null; to: number | null; nonce: number } | null>(null)
  let focusNonce = 0
  function focusSource(agent: string, path: string | null, from: number | null, to: number | null) {
    sourceFocus.value = { agent, path, from, to, nonce: ++focusNonce }
  }
  /** Seções abertas ou recolhidas (chave livre por painel), todas abertas por padrão. */
  const collapsed = reactive<Record<string, boolean>>({})
  /** Filtros marcados no painel Beliefs: nenhum marcado mostra os três grupos; marcados, só os escolhidos. */
  const beliefFilter = reactive<Record<BeliefGroup, boolean>>({ self: false, msg: false, env: false })
  const beliefShown = (group: BeliefGroup) => !Object.values(beliefFilter).some(Boolean) || beliefFilter[group]

  /** A intenção que tem o intended means na pilha dela, no estado do ciclo exibido. */
  function intentionOfIntendedMeans(intendedMeansId: string): string | null {
    return state.value?.intentions?.find((i) => i.levels.some((l) => l.intendedMeansId === intendedMeansId))?.id ?? null
  }
  function selectIntention(id: string | null) {
    selectedIntentionId.value = id
  }
  function selectIntendedMeans(id: string | null) {
    selectedIntendedMeansId.value = id
  }
  function toggleSection(key: string) {
    collapsed[key] = !collapsed[key]
  }
  const isOpen = (key: string) => !collapsed[key]

  return { state, loading, error, sourceFocus, focusSource, selectedIntentionId, sourceMode, selectedIntendedMeansId, selectIntendedMeans, collapsed, beliefFilter, beliefShown, intentionOfIntendedMeans, selectIntention, toggleSection, isOpen }
})
