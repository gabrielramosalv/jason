import { computed, reactive } from 'vue'
import { FEATURES, SUS_COUNT } from '../domain/questions'
import { sendFeedback } from '../services/feedback.service'

export interface FeatureAnswer {
  ease?: number
  usefulness?: number
  comment: string
  skipped?: boolean
}

const blank = () => ({
  step: 0,
  code: '',
  features: {} as Record<string, FeatureAnswer>,
  sus: [] as (number | undefined)[],
  /** Identifica este preenchimento: tentar de novo não duplica a linha na planilha. */
  id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  sending: 'idle' as 'idle' | 'sending' | 'sent' | 'failed',
})

/** Fica fora do componente: fechar a caixa não perde as respostas. */
const state = reactive(blank())

// passo 0: código; depois uma funcionalidade por passo; depois uma afirmação do SUS por passo; por último, o fim
const FIRST_SUS = 1 + FEATURES.length
const END = FIRST_SUS + SUS_COUNT

export function useFeedback() {
  const feature = computed(() => (state.step >= 1 && state.step < FIRST_SUS ? FEATURES[state.step - 1]! : null))
  const answer = computed(() => (feature.value ? (state.features[feature.value.key] ??= { comment: '' }) : null))
  const susIndex = computed(() => (state.step >= FIRST_SUS && state.step < END ? state.step - FIRST_SUS : null))
  const done = computed(() => state.step >= END)

  const canAdvance = computed(() => {
    if (answer.value) return answer.value.ease !== undefined && answer.value.usefulness !== undefined
    if (susIndex.value !== null) return state.sus[susIndex.value] !== undefined
    return true
  })
  const rated = computed(() => Object.values(state.features).filter((a) => !a.skipped && a.ease !== undefined && a.usefulness !== undefined).length)

  function next() {
    if (!canAdvance.value) return
    if (answer.value) answer.value.skipped = false
    state.step = Math.min(END, state.step + 1)
  }
  function back() {
    state.step = Math.max(0, state.step - 1)
  }
  function skip() {
    if (answer.value) answer.value.skipped = true
    else if (susIndex.value !== null) state.sus[susIndex.value] = undefined
    state.step = Math.min(END, state.step + 1)
  }
  /** O que foi avaliado; uma funcionalidade pulada fica de fora. */
  const ratings = () =>
    FEATURES.flatMap((f) => {
      const a = state.features[f.key]
      if (!a || a.skipped || a.ease === undefined || a.usefulness === undefined) return []
      return [{ key: f.key, label: f.label, ease: a.ease, usefulness: a.usefulness, comment: a.comment.trim() }]
    })

  async function send(version: string) {
    if (state.sending === 'sending' || state.sending === 'sent') return
    state.sending = 'sending'
    try {
      await sendFeedback({ id: state.id, code: state.code.trim(), version, features: ratings(), sus: Array.from({ length: SUS_COUNT }, (_, i) => state.sus[i] ?? null) })
      state.sending = 'sent'
    } catch {
      state.sending = 'failed'
    }
  }

  function restart() {
    Object.assign(state, blank())
  }

  const answered = computed(() => state.sus.filter((v) => v !== undefined).length)

  return { state, feature, answer, susIndex, done, canAdvance, rated, answered, send, next, back, skip, restart }
}
