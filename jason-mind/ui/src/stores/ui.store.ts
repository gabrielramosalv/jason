import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { ESSENTIAL_KEY } from '@/features/help/domain/tour-steps'

const WELCOME_KEY = 'mind-ui.welcome-seen'

export type PopoverKind = 'feedback' | 'settings' | 'metrics' | null

/** Estado passageiro da interface: o popover aberto no canto, a legenda e o tour guiado. */
export const useUiStore = defineStore('ui', () => {
  const popover = ref<PopoverKind>(null)
  const legend = ref(false)
  /** Capítulo e passo do tutorial em andamento; nulo quando fechado. */
  const tour = ref<{ chapter: string; step: number } | null>(null)
  /** Menu inicial do tutorial, onde se escolhe o tour curto ou um capítulo. */
  const tourMenu = ref(false)
  const helpMenu = ref(false)
  /** O menu Help e os popovers do canto não ficam abertos juntos: abrir um fecha o outro. */
  watch(helpMenu, (open) => {
    if (open) popover.value = null
  })
  watch(popover, (kind) => {
    if (kind) helpMenu.value = false
  })
  /** Tela de boas-vindas aberta: na primeira visita do navegador e quando o item Welcome do Help a pede. */
  const welcome = ref(localStorage.getItem(WELCOME_KEY) === null)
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

  function closeWelcome() {
    welcome.value = false
    localStorage.setItem(WELCOME_KEY, '1')
  }

  function openWelcome() {
    helpMenu.value = false
    welcome.value = true
  }

  function startTour(chapter: string = ESSENTIAL_KEY) {
    helpMenu.value = false
    tourMenu.value = false
    popover.value = null
    tour.value = { chapter, step: 0 }
  }

  function openTourMenu() {
    helpMenu.value = false
    tourMenu.value = true
  }

  return { popover, settingsTab, openSettings, legend, tour, tourMenu, openTourMenu, helpMenu, welcome, closeWelcome, openWelcome, searchOpen, relevantOnly, toggle, startTour }
})
