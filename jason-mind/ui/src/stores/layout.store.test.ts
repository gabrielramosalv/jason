import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useLayoutStore } from './layout.store'

const fresh = () => {
  setActivePinia(createPinia())
  return useLayoutStore()
}

describe('o que o mapa mostra', () => {
  beforeEach(() => localStorage.clear())

  it('volta como o usuário deixou', async () => {
    const layout = fresh()
    layout.mapTypes = ['belief']
    layout.mapLogs = false
    await nextTick()

    const reloaded = fresh()
    expect(reloaded.mapTypes).toEqual(['belief'])
    expect(reloaded.mapLogs).toBe(false)
  })

  it('usa o padrão quando o que está salvo não serve', () => {
    localStorage.setItem('mind-inspector:map-shown', '{quebrado')

    const layout = fresh()
    expect(layout.mapTypes).toContain('message')
    expect(layout.mapLogs).toBe(true)
  })
})

describe('o que a pessoa deixou aberto e onde', () => {
  beforeEach(() => localStorage.clear())

  const place = { x: 10, y: 20, w: 300, h: 200, z: 2, w0: 300, h0: 200, ax: 'l', ay: 't', mx: 10, my: 20 } as const

  it('volta depois de recarregar', async () => {
    const layout = fresh()
    layout.chatSide = true
    layout.agentsOpen = false
    layout.chatBox = { x: 1, y: 2, w: 400, h: 500 }
    layout.windows.timeline.bel = place
    await nextTick()

    const reloaded = fresh()
    expect(reloaded.chatSide).toBe(true)
    expect(reloaded.agentsOpen).toBe(false)
    expect(reloaded.chatBox).toEqual({ x: 1, y: 2, w: 400, h: 500 })
    expect(reloaded.windows.timeline.bel).toEqual(place)
  })

  it('redefinir o layout esquece posições e tamanhos', () => {
    const layout = fresh()
    layout.agentsOpen = false
    layout.windows.agents.bel = place
    layout.reset()

    expect(layout.agentsOpen).toBe(true)
    expect(layout.windows.agents).toEqual({})
  })
})
