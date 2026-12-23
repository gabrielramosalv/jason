<script setup lang="ts">
import DialogHeader from '@/shared/components/DialogHeader.vue'
import Notice from '@/shared/components/Notice.vue'
import { onMounted, ref, watch } from 'vue'
import { Button, Icon, Segmented, TextArea, TextField } from '@/shared/ui'
import { useSessionStore } from '@/stores/session.store'
import { useUiStore } from '@/stores/ui.store'
import FeaturePreview from './FeaturePreview.vue'
import { useFeedback } from '../composables/useFeedback'
import { FEATURES, SCALE, SUS_COUNT, TEXT, UX_LITE, susText } from '../domain/questions'

const SCALE_OPTIONS = SCALE.map((n) => ({ value: n, label: String(n) }))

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
  <div style="position: absolute; inset: 0; z-index: calc(var(--z-dialog) - 1); background: var(--scrim)" @click="close" />
  <!-- as teclas digitadas aqui não são atalhos da tela de trás -->
  <div ref="dialog" role="dialog" :aria-label="TEXT.title" tabindex="-1" class="mi-dialog mi-feedback" @keydown.stop @keydown.esc="close">
    <DialogHeader :title="TEXT.title" icon="feedback" :close-label="TEXT.close" @close="close" />

    <div class="mi-fbbody">
      <template v-if="state.step === 0">
        <p class="mi-fblead">{{ TEXT.intro }}</p>
        <p class="mi-fblead">{{ TEXT.consent }}</p>
        <label class="mi-fbfield mi-fbbottom">
          <span>{{ TEXT.code }}</span>
          <TextField v-model="state.code" type="text" maxlength="40" style="width: 100%" @keydown.enter="next" />
          <span class="mi-fbhint">{{ TEXT.codeHint }}</span>
        </label>
      </template>

      <template v-else-if="feature && answer">
        <span class="mi-fbhint">{{ TEXT.feature }} {{ state.step }} {{ TEXT.of }} {{ FEATURES.length }}</span>
        <strong class="mi-fbtitle">{{ feature.title }}</strong>
        <div class="mi-fbcols">
          <figure class="mi-fbfig">
            <FeaturePreview :feature="feature.key" :label="feature.title" />
            <figcaption class="mi-fbhint">{{ feature.about }}</figcaption>
          </figure>
          <div class="mi-fbform">
        <fieldset v-for="q in UX_LITE" :key="q.key" class="mi-fbq">
          <legend>{{ q.text }}</legend>
          <Segmented v-model="answer[q.key]" :label="q.text" fill :options="SCALE_OPTIONS" />
          <div class="mi-fbends"><span>{{ TEXT.disagree }}</span><span>{{ TEXT.agree }}</span></div>
        </fieldset>
        <label class="mi-fbfield">
          <span>{{ TEXT.comment }}</span>
          <TextArea v-model="answer.comment" rows="4" style="width: 100%" :placeholder="TEXT.commentHint" />
        </label>
          </div>
        </div>
      </template>

      <template v-else-if="susIndex !== null">
        <span class="mi-fbhint">{{ TEXT.whole }} · {{ susIndex + 1 }} {{ TEXT.of }} {{ SUS_COUNT }}</span>
        <fieldset :key="susIndex" class="mi-fbq">
          <legend class="mi-fbtitle">{{ susText(susIndex) }}</legend>
          <Segmented v-model="state.sus[susIndex]" :label="susText(susIndex)" fill :options="SCALE_OPTIONS" />
          <div class="mi-fbends"><span>{{ TEXT.disagree }}</span><span>{{ TEXT.agree }}</span></div>
        </fieldset>
      </template>

      <template v-else>
        <strong class="mi-fbtitle" role="status">{{ state.sending === 'sent' ? TEXT.thanks : TEXT.review }}</strong>
        <p>{{ TEXT.rated }}: {{ rated }} {{ TEXT.of }} {{ FEATURES.length }}<br />{{ TEXT.answered }}: {{ answered }} {{ TEXT.of }} {{ SUS_COUNT }}</p>
        <Notice v-if="state.sending === 'failed'" role="alert">{{ TEXT.failed }}</Notice>
        <p v-else-if="!rated && !answered" class="mi-muted">{{ TEXT.empty }}</p>
        <p v-else-if="state.sending !== 'sent'">{{ TEXT.consent }}</p>
      </template>
    </div>

    <div class="mi-fbfoot">
      <Button v-if="state.step > 0 && state.sending !== 'sending' && state.sending !== 'sent'" @click="back">{{ TEXT.back }}</Button>
      <span style="flex: 1" />
      <Button v-if="feature || susIndex !== null" @click="skip">{{ TEXT.skip }}</Button>
      <Button v-if="!done" variant="primary" :disabled="!canAdvance" @click="next">{{ TEXT.next }}</Button>
      <template v-else-if="state.sending === 'sent'">
        <Button @click="restart">{{ TEXT.restart }}</Button>
        <Button variant="primary" @click="close">{{ TEXT.close }}</Button>
      </template>
      <Button v-else variant="primary" :loading="state.sending === 'sending'" :disabled="!rated && !answered" @click="send(session.mas?.versions.mind ?? '')">
        {{ state.sending === 'sending' ? TEXT.sending : state.sending === 'failed' ? TEXT.retry : TEXT.send }}
      </Button>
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
  font-size: var(--fs-lead);
  line-height: var(--lh-body);
}
.mi-fbhint {
  color: var(--text-muted);
}
.mi-fbbody .mi-field,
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
  font-size: var(--fs-title);
}
/* o código fica no pé da caixa */
.mi-fbbottom {
  margin-top: auto;
}
.mi-fbtitle {
  font-size: var(--fs-title);
  font-weight: var(--fw-medium);
}
.mi-fbfield {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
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
.mi-fbends {
  display: flex;
  justify-content: space-between;
  margin-top: var(--sp-4);
  font-size: var(--fs-body);
  color: var(--text-muted);
}
.mi-fbfoot {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  padding: var(--sp-8) var(--sp-12);
  border-top: 1px solid var(--bd);
}
.mi-fbfoot .primary:disabled {
  opacity: var(--op-soft);
  cursor: default;
}
</style>
