import { ref } from 'vue'
import { defineStore } from 'pinia'

export type PopoverKind = 'feedback' | 'settings' | 'metrics' | null

/** Estado passageiro da interface: o popover aberto no canto, a legenda e o tour guiado. */
export const useUiStore = defineStore('ui', () => {
  const popover = ref<PopoverKind>(null)
  const legend = ref(false)
  /** Passo atual do tour; nulo quando fechado. */
  const tour = ref<number | null>(null)
  const helpMenu = ref(false)
  /** Caixa flutuante de busca nos ciclos aberta ou minimizada. */
  const searchOpen = ref(false)
  /** "Show only relevant cycles": a Timeline só desenha os ciclos com atividade e o anterior e o próximo do ciclo pulam os sem atividade. */
  const relevantOnly = ref(false)

  /** Aba pedida ao abrir as settings (por exemplo "chatgpt"); o SettingsPopover a lê ao montar. */
  const settingsTab = ref<string | null>(null)
  function openSettings(tab: string | null = null) {
    settingsTab.value = tab
    popover.value = 'settings'
  }

  function toggle(kind: Exclude<PopoverKind, null>) {
    popover.value = popover.value === kind ? null : kind
  }

  function startTour() {
    helpMenu.value = false
    popover.value = null
    tour.value = 0
  }

  return { popover, settingsTab, openSettings, legend, tour, helpMenu, searchOpen, relevantOnly, toggle, startTour }
})
