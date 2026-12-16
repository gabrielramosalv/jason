import { reactive } from 'vue'
import { defineStore } from 'pinia'
import type { PanelKey } from '@/features/layout/domain/dock-tree'

export type NoveltyKey = 'reasoning' | 'events' | 'search' | 'relevant' | 'usage' | 'timeline' | 'settings' | 'help'

/** As funções novas que ainda não foram abertas mostram uma bolinha até o primeiro clique. Hoje nenhuma está marcada como nova, então nenhuma bolinha aparece. */
/** Os painéis novos: a bolinha vale para a aba e para o botão da barra lateral. */
export const PANEL_NOVELTY: Partial<Record<PanelKey, NoveltyKey>> = { reason: 'reasoning', ev: 'events' }

export const useNoveltyStore = defineStore('novelty', () => {
  const unseen = reactive(new Set<NoveltyKey>())
  const isNew = (key: NoveltyKey) => unseen.has(key)
  function markSeen(key: NoveltyKey) {
    unseen.delete(key)
  }
  return { isNew, markSeen }
})
