import { ref, shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { baseName, lookupSnippet } from '@/features/chat/domain/source-ref'
import type { SourceHint, SourceLookup } from '@/features/chat/domain/source-ref'
import { inspectorService } from '@/features/inspector/services/inspector.service'
import type { Plan, SourceFile } from '@/features/inspector/types/state.types'

const FRESH_MS = 30_000

/** O código-fonte dos agentes que as respostas do chat citam, lido uma vez e relido de tempos em tempos, para ligar arquivo, linhas e trechos ao Source code. */
export const useSourceIndexStore = defineStore('source-index', () => {
  const byAgent = shallowReactive(new Map<string, SourceFile[]>())
  const plansByAgent = shallowReactive(new Map<string, Plan[]>())
  const loadedAt = new Map<string, number>()
  const version = ref(0)

  async function ensure(agents: readonly string[]) {
    const stale = agents.filter((a) => Date.now() - (loadedAt.get(a) ?? 0) > FRESH_MS)
    await Promise.all(stale.map(async (agent) => {
      loadedAt.set(agent, Date.now())
      try {
        const [sources, plans] = await Promise.all([inspectorService.sources(agent, null), inspectorService.plans(agent, null)])
        if (sources.data) byAgent.set(agent, sources.data.files)
        if (plans.data) plansByAgent.set(agent, plans.data.plans)
        version.value++
      } catch {
        loadedAt.delete(agent)
      }
    }))
  }

  const lookup = (agents: readonly string[]): SourceLookup => (code: string, hint: SourceHint) => lookupSnippet(byAgent, agents, code, hint)

  /** O caminho completo do arquivo no agente, a partir do nome (`leader.asl`). */
  const pathOf = (agent: string, file: string) => byAgent.get(agent)?.find((f) => baseName(f.path) === file)?.path ?? null
  const has = (agent: string, file: string) => pathOf(agent, file) !== null

  /** O plano de um agente pelo rótulo interno (`p__1`). */
  const planOf = (agent: string, label: string) => plansByAgent.get(agent)?.find((p) => p.label === label) ?? null
  /** O primeiro agente da resposta que tem um plano com esse rótulo. */
  const planOwner = (agents: readonly string[]) => (label: string) => agents.find((a) => planOf(a, label)) ?? null

  return { version, ensure, lookup, pathOf, has, planOf, planOwner }
})
