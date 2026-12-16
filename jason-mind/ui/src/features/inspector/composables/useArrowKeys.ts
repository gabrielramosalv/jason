import { onBeforeUnmount, onMounted } from 'vue'
import { useSearchStore } from '@/stores/search.store'
import { useSessionStore } from '@/stores/session.store'

/** Evento que o Reasoning escuta para andar um quadro do Step by Step (detalhe: 1 ou -1). */
export const REASONING_STEP_EVENT = 'mind:reasoning-step'

const typing = (el: Element | null) => !!el && (el.matches('input, textarea, select, [contenteditable="true"]') || !!el.closest('[role="dialog"], [role="menu"], [role="listbox"]'))

/**
 * Setas do teclado: com o Reasoning em foco (o último clique ou o foco do teclado caiu nele) andam os quadros do
 * Step by Step; com o resto da tela em foco andam os ciclos, como os botões de anterior e próximo.
 */
export function useArrowKeys() {
  const session = useSessionStore()
  const search = useSearchStore()
  let reasoningFocused = false

  const inReasoning = (el: EventTarget | null) => el instanceof Element && !!el.closest('[data-k="reason"]')
  const onPointer = (e: PointerEvent) => {
    reasoningFocused = inReasoning(e.target)
  }
  const onFocus = (e: FocusEvent) => {
    if (e.target instanceof HTMLElement && e.target !== document.body) reasoningFocused = inReasoning(e.target)
  }
  function onKey(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    if (session.allAgents || typing(document.activeElement)) return
    const delta = e.key === 'ArrowRight' ? 1 : -1
    if (reasoningFocused) window.dispatchEvent(new CustomEvent(REASONING_STEP_EVENT, { detail: delta }))
    else if (search.onlyHits && search.active) {
      const base = session.shown?.cycle ?? session.selected?.newestCycle
      const target = base == null ? null : search.hitCycle(base, delta as 1 | -1)
      if (target != null) session.goToCycle(target)
    } else session.step(delta)
    e.preventDefault()
  }

  onMounted(() => {
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('focusin', onFocus)
    window.addEventListener('keydown', onKey)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('pointerdown', onPointer, true)
    window.removeEventListener('focusin', onFocus)
    window.removeEventListener('keydown', onKey)
  })
}
