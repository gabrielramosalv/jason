<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Icon } from '@/shared/ui'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import FeaturePreview from './FeaturePreview.vue'
import { useFeedback } from '../composables/useFeedback'
import { FEATURES, SCALE, SUS, TEXT, UX_LITE } from '../domain/questions'

/** O feedback como um roteiro, um passo por vez. */
const ui = useUiStore()
const session = useSessionStore()
const { state, feature, answer, susIndex, done, canAdvance, rated, answered, send, next, back, skip, restart } = useFeedback()

const dialog = ref<HTMLElement | null>(null)
const close = () => (ui.popover = null)
onMounted(() => dialog.value?.focus())
// o botão com foco pode sumir ao trocar de passo; o foco volta para a caixa e o Esc segue valendo
watch(
  () => state.step,
  () => dialog.value?.focus(),
)
</script>

<template>
  <div style="position: absolute; inset: 0; z-index: 40; background: var(--scrim)" @click="close" />
  <!-- as teclas digitadas aqui não são atalhos da tela de trás -->
  <div ref="dialog" role="dialog" :aria-label="TEXT.title" tabindex="-1" class="mi-dialog mi-feedback" @keydown.stop @keydown.esc="close">
    <div class="mi-ph"><h2 style="display: inline-flex; align-items: center; gap: var(--sp-4)"><Icon name="feedback" />{{ TEXT.title }}</h2><button type="button" class="mi-btn mi-icon" :title="TEXT.close" :aria-label="TEXT.close" style="margin-left: auto; border-color: transparent; color: var(--c-8a8f99)" @click="close"><Icon name="close" /></button></div>

    <div class="mi-fbbody">
      <template v-if="state.step === 0">
        <p class="mi-fblead">{{ TEXT.intro }}</p>
        <p class="mi-fblead">{{ TEXT.consent }}</p>
        <label class="mi-fbfield mi-fbbottom">
          <span>{{ TEXT.code }}</span>
          <input v-model="state.code" type="text" maxlength="40" class="mi-fbinput" @keydown.enter="next" />
          <span class="mi-fbhint">{{ TEXT.codeHint }}</span>
        </label>
      </template>

      <template v-else-if="feature && answer">
        <span class="mi-fbhint">{{ TEXT.feature }} {{ state.step }} {{ TEXT.of }} {{ FEATURES.length }}</span>
        <strong class="mi-fbtitle">{{ feature.label }}</strong>
        <div class="mi-fbcols">
          <figure class="mi-fbfig">
            <FeaturePreview :feature="feature.key" :label="feature.label" />
            <figcaption class="mi-fbhint">{{ feature.about }}</figcaption>
          </figure>
          <div class="mi-fbform">
        <fieldset v-for="q in UX_LITE" :key="q.key" class="mi-fbq">
          <legend>{{ q.text }}</legend>
          <div class="mi-fbscale">
            <button v-for="n in SCALE" :key="n" type="button" :aria-pressed="answer[q.key] === n" @click="answer[q.key] = n">{{ n }}</button>
          </div>
          <div class="mi-fbends"><span>Discordo totalmente</span><span>Concordo totalmente</span></div>
        </fieldset>
        <label class="mi-fbfield">
          <span>{{ TEXT.comment }}</span>
          <textarea v-model="answer.comment" rows="4" class="mi-fbinput" :placeholder="TEXT.commentHint" />
        </label>
          </div>
        </div>
      </template>

      <template v-else-if="susIndex !== null">
        <span class="mi-fbhint">{{ TEXT.whole }} · {{ susIndex + 1 }} {{ TEXT.of }} {{ SUS.length }}</span>
        <fieldset :key="susIndex" class="mi-fbq">
          <legend class="mi-fbtitle">{{ SUS[susIndex] }}</legend>
          <div class="mi-fbscale">
            <button v-for="n in SCALE" :key="n" type="button" :aria-pressed="state.sus[susIndex] === n" @click="state.sus[susIndex] = n">{{ n }}</button>
          </div>
          <div class="mi-fbends"><span>Discordo totalmente</span><span>Concordo totalmente</span></div>
        </fieldset>
      </template>

      <template v-else>
        <strong class="mi-fbtitle" role="status">{{ state.sending === 'sent' ? TEXT.thanks : TEXT.review }}</strong>
        <p>{{ TEXT.rated }}: {{ rated }} {{ TEXT.of }} {{ FEATURES.length }}<br />{{ TEXT.answered }}: {{ answered }} {{ TEXT.of }} {{ SUS.length }}</p>
        <p v-if="state.sending === 'failed'" class="mi-warnbox" role="alert">{{ TEXT.failed }}</p>
        <p v-else-if="!rated && !answered" class="mi-muted">{{ TEXT.empty }}</p>
        <p v-else-if="state.sending !== 'sent'">{{ TEXT.consent }}</p>
      </template>
    </div>

    <div class="mi-fbfoot">
      <button v-if="state.step > 0 && state.sending !== 'sending' && state.sending !== 'sent'" type="button" class="mi-btn" @click="back">{{ TEXT.back }}</button>
      <span style="flex: 1" />
      <button v-if="feature || susIndex !== null" type="button" class="mi-btn" @click="skip">{{ TEXT.skip }}</button>
      <button v-if="!done" type="button" class="mi-btn primary" :disabled="!canAdvance" @click="next">{{ TEXT.next }}</button>
      <template v-else-if="state.sending === 'sent'">
        <button type="button" class="mi-btn" @click="restart">{{ TEXT.restart }}</button>
        <button type="button" class="mi-btn primary" @click="close">{{ TEXT.close }}</button>
      </template>
      <button v-else type="button" class="mi-btn primary" :disabled="state.sending === 'sending' || (!rated && !answered)" @click="send(session.mas?.versions.mind ?? '')">
        {{ state.sending === 'sending' ? TEXT.sending : state.sending === 'failed' ? TEXT.retry : TEXT.send }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.mi-feedback {
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 1180px;
  max-width: calc(100% - 32px);
  height: 700px;
  max-height: calc(100% - 32px);
  outline: none;
}
.mi-fbbody {
  flex: 1 1 0;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--sp-16);
  padding: var(--sp-16);
  font-size: calc(15px * var(--font-scale, 1));
  line-height: 1.5;
}
.mi-fbhint {
  color: var(--c-8a8f99, #8a8f99);
}
.mi-fbbody .mi-fbinput,
.mi-fbbody .mi-fbscale button {
  font-size: calc(15px * var(--font-scale, 1));
}
.mi-fbbody p {
  margin: 0;
}
.mi-fbcols {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-24);
  align-items: flex-start;
}
.mi-fbfig {
  flex: 3 1 520px;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-8);
}
.mi-fbform {
  flex: 2 1 300px;
  display: flex;
  flex-direction: column;
  gap: var(--sp-16);
}
/* o texto de abertura, do tamanho do título de uma funcionalidade */
.mi-fblead {
  font-size: calc(17px * var(--font-scale, 1));
}
/* o código fica no pé da caixa */
.mi-fbbottom {
  margin-top: auto;
}
.mi-fbtitle {
  font-size: calc(17px * var(--font-scale, 1));
  font-weight: 500;
}
.mi-fbfield {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
}
.mi-fbinput {
  box-sizing: border-box;
  width: 100%;
  padding: var(--sp-8);
  font: inherit;
  color: inherit;
  background: var(--bg-code);
  border: 1px solid var(--bd-idle);
  border-radius: 6px;
  outline: none;
  resize: vertical;
}
.mi-fbq {
  margin: 0;
  padding: 0;
  border: none;
}
.mi-fbq legend {
  padding: 0;
  margin-bottom: var(--sp-8);
}
.mi-fbscale {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--sp-4);
}
.mi-fbscale button {
  height: 32px;
  border: 1px solid var(--bd-idle);
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.mi-fbscale button:hover {
  background: var(--sel-hover);
}
.mi-fbscale button[aria-pressed='true'] {
  border-color: var(--btn-primary-bg);
  background: var(--btn-primary-bg);
  color: var(--btn-primary-fg);
}
.mi-fbends {
  display: flex;
  justify-content: space-between;
  margin-top: var(--sp-4);
  font-size: calc(13px * var(--font-scale, 1));
  color: var(--c-8a8f99, #8a8f99);
}
.mi-fbfoot {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  padding: var(--sp-8) var(--sp-12);
  border-top: 1px solid var(--bd-card);
}
.mi-fbfoot .primary:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
