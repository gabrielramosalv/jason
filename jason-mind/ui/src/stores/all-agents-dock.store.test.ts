import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useAllAgentsDockStore } from './all-agents-dock.store'
import { useSessionStore } from './session.store'

const fresh = () => {
  setActivePinia(createPinia())
  return { dock: useAllAgentsDockStore(), session: useSessionStore() }
}

describe('o dock do All agents', () => {
  beforeEach(() => localStorage.clear())

  it('começa com a Activity como aba, atrás do Console', () => {
    const { dock } = fresh()
    expect(dock.hidden).not.toContain('activity')
    expect(dock.tree).toMatchObject({ k: 'console' })
  })

  it('volta com a altura, os painéis e as janelas de quando a pessoa saiu', async () => {
    const { dock, session } = fresh()
    dock.height = 320
    dock.hide('activity')
    session.toggleFocus('bob')
    await nextTick()
    session.hideWindow('bel')
    await nextTick()

    const reloaded = fresh()
    expect(reloaded.dock.height).toBe(320)
    expect(reloaded.dock.hidden).toContain('activity')
    reloaded.session.toggleFocus('bob')
    await nextTick()
    expect(reloaded.session.sidePanels.bel).toBeUndefined()
    expect(reloaded.session.sidePanels.int).toBe(true)
  })
})
