import { computed, onScopeDispose, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { t } from '@/shared/i18n'
import type { ChatModel } from '@/features/chat/domain/chat-types'
import { chatGptService } from '@/features/chat/services/chatgpt.service'
import type { ChatGptStatus } from '@/features/chat/services/chatgpt.service'

const KEY = 'mind-ui.chat'
/** Onde o login foi iniciado: a volta da OpenAI reabre o chat ou as configurações. */
const ORIGIN_KEY = 'mind-ui.ai-signin-origin'
export type SignInOrigin = 'chat' | 'settings'

/** Janela de contexto usada quando a OpenAI não informa a do modelo (marcada como estimada). */
export const DEFAULT_CONTEXT_WINDOW = 128_000

function load(): { chatgptModel: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { chatgptModel: saved.chatgptModel ?? '' }
  } catch {
    return { chatgptModel: '' }
  }
}

/** A conta ChatGPT e o modelo escolhido, compartilhados por todos os recursos de IA da UI (o chat é o primeiro). */
export const useAiStore = defineStore('ai', () => {
  const saved = load()
  /** O modelo escolhido e a lista que a conta ChatGPT conectada oferece. */
  const model = ref(saved.chatgptModel)
  const chatgpt = ref<ChatGptStatus | null>(null)
  const chatgptError = ref<string | null>(null)
  /** Verdadeiro depois de um Cancel, até um novo login: a espera some da tela mesmo que o Mind API ainda guarde a tentativa. */
  const signInCancelled = ref(false)
  const models = ref<ChatModel[]>([])
  const modelsError = ref<string | null>(null)
  /** Janela de contexto do modelo escolhido: a informada pela OpenAI ou, sem ela, uma estimativa. */
  const contextWindow = computed(() => models.value.find((m) => m.name === model.value)?.contextWindow ?? DEFAULT_CONTEXT_WINDOW)
  const contextWindowEstimated = computed(() => !models.value.find((m) => m.name === model.value)?.contextWindow)

  watch(model, () => localStorage.setItem(KEY, JSON.stringify({ chatgptModel: model.value })))

  async function refreshModels() {
    try {
      await refreshChatGpt()
      models.value = chatgpt.value?.connected ? (await chatGptService.models()).map((m) => ({ name: m.slug, label: m.displayName, contextWindow: m.contextWindow ?? null })) : []
      modelsError.value = null
      if (models.value.length && !models.value.some((m) => m.name === model.value)) model.value = models.value[0]!.name
    } catch (cause) {
      models.value = []
      modelsError.value = cause instanceof Error ? cause.message : t('chatError.models')
    }
  }

  async function refreshChatGpt() {
    try {
      chatgpt.value = await chatGptService.status()
      chatgptError.value = null
    } catch (cause) {
      chatgpt.value = null
      chatgptError.value = cause instanceof Error ? cause.message : t('chatError.noAnswer')
    }
  }

  /** Abre o login da OpenAI no navegador; a volta chega pela URL da UI (`?chatgpt=connected`). */
  async function connectChatGpt(origin: SignInOrigin = 'chat'): Promise<string | null> {
    signInCancelled.value = false
    localStorage.setItem(ORIGIN_KEY, origin)
    try {
      const out = await chatGptService.connect()
      chatgptError.value = null
      return out && !out.opened ? out.authorizationUrl : null
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : t('chatError.signIn')
      return null
    }
  }

  /** Desiste do login que espera o navegador e volta ao estado sem conta. */
  async function cancelChatGptSignIn() {
    signInCancelled.value = true
    chatgptError.value = null
    try {
      chatgpt.value = await chatGptService.cancel()
    } catch {
      /* o Mind API pode não ter a rota (versão antiga): a UI volta ao início do mesmo jeito */
    }
  }

  async function disconnectChatGpt() {
    try {
      chatgpt.value = await chatGptService.disconnect()
      models.value = []
    } catch (cause) {
      chatgptError.value = cause instanceof Error ? cause.message : t('chatError.disconnect')
    }
  }

  /** Lê o resultado do login que a volta da OpenAI deixou na URL e o tira dela. */
  /** Lê o retorno do login; devolve verdadeiro quando a conta voltou conectada. */
  function consumeSignInResult(): { connected: boolean; origin: SignInOrigin } | null {
    const url = new URL(window.location.href)
    const result = url.searchParams.get('chatgpt')
    if (!result) return null
    const origin: SignInOrigin = localStorage.getItem(ORIGIN_KEY) === 'settings' ? 'settings' : 'chat'
    localStorage.removeItem(ORIGIN_KEY)
    if (result !== 'connected') chatgptError.value = t('chatError.siwc', { reason: url.searchParams.get('reason') ?? t('chatError.unknownReason') })
    url.searchParams.delete('chatgpt')
    url.searchParams.delete('reason')
    window.history.replaceState(window.history.state, '', url.toString())
    void refreshModels()
    return { connected: result === 'connected', origin }
  }

  /** Há um login aberto no navegador: a UI consulta o estado sozinha a cada 2 s, até conectar, dar erro ou passar 10 min. */
  const waiting = computed(() => !!chatgpt.value?.pending && !chatgpt.value.connected && !signInCancelled.value)
  let pollTimer: number | undefined
  let pollStart = 0
  watch(waiting, (on) => {
    window.clearInterval(pollTimer)
    if (!on) return
    pollStart = Date.now()
    pollTimer = window.setInterval(() => {
      if (Date.now() - pollStart > 10 * 60_000) window.clearInterval(pollTimer)
      else void refreshModels()
    }, 2000)
  }, { immediate: true })
  onScopeDispose(() => window.clearInterval(pollTimer))

  /** O estado da conta e a lista de modelos são lidos uma vez, ao criar o store. */
  void refreshModels()

  return {
    waiting, model, models, modelsError, contextWindow, contextWindowEstimated,
    chatgpt, chatgptError, signInCancelled, refreshModels, refreshChatGpt, connectChatGpt, cancelChatGptSignIn, disconnectChatGpt, consumeSignInResult,
  }
})
