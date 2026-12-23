<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import LanguageSelect from '@/shared/components/LanguageSelect.vue'
import { Button, Icon } from '@/shared/ui'
import type { IconName } from '@/shared/ui'
import type { MessageKey } from '@/shared/i18n'
import { useUiStore } from '@/stores/ui.store'

/** Tela de boas-vindas: aparece uma vez por navegador e reabre pelo item Welcome do menu Help. */
const ui = useUiStore()

const PARTS: { icon: IconName; key: string }[] = [
  { icon: 'agents', key: 'agents' },
  { icon: 'cycle', key: 'agent' },
  { icon: 'belief', key: 'state' },
  { icon: 'reasoning', key: 'reasoning' },
  { icon: 'info', key: 'lifecycle' },
  { icon: 'search-cycles', key: 'search' },
  { icon: 'message', key: 'messages' },
  { icon: 'timeline-on', key: 'timeline' },
  { icon: 'sparkle', key: 'chat' },
] as const

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.stopPropagation()
  ui.closeWelcome()
}
onMounted(() => window.addEventListener('keydown', onKey, true))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
</script>

<template>
  <div class="mi-welcome mi-mapbg" role="dialog" aria-modal="true" aria-labelledby="mi-welcome-title">
    <div class="mi-welcome-lang"><LanguageSelect /></div>
    <div class="mi-welcome-body">
      <p class="mi-in mi-welcome-hello" style="--i: 0"><span class="mi-welcome-wave" aria-hidden="true">👋</span>{{ $t('welcome.hello') }}</p>
      <h1 id="mi-welcome-title" class="mi-in" style="--i: 1">{{ $t('welcome.title') }}</h1>
      <p class="mi-in mi-welcome-lead" style="--i: 2">{{ $t('welcome.lead') }}</p>
      <div class="mi-welcome-grid">
        <div v-for="(p, n) in PARTS" :key="p.key" class="mi-in mi-welcome-part" :style="{ '--i': 3 + n }">
          <span class="mi-welcome-icon"><Icon :name="p.icon" /></span>
          <div>
            <strong>{{ $t(`welcome.part.${p.key}.title` as MessageKey) }}</strong>
            <p>{{ $t(`welcome.part.${p.key}.text` as MessageKey) }}</p>
          </div>
        </div>
      </div>
      <div class="mi-in mi-welcome-actions" style="--i: 12">
        <Button variant="primary" @click="ui.closeWelcome()">{{ $t('welcome.start') }}</Button>
        <Button variant="ghost" @click="ui.closeWelcome(); ui.startTour()">{{ $t('welcome.tour') }}</Button>
      </div>
      <p class="mi-in mi-credit mi-welcome-credit" style="--i: 13">{{ $t('settings.credit') }} <a href="https://github.com/gabrielramosalv" target="_blank" rel="noopener noreferrer">Gabriel Lima</a> · {{ $t('settings.creditBuilt') }} <a href="https://jason-lang.github.io/" target="_blank" rel="noopener noreferrer">Jason</a>, {{ $t('settings.creditBy') }}</p>
    </div>
  </div>
</template>

<style scoped>
.mi-welcome { position: fixed; inset: 0; z-index: calc(var(--z-tour) + 3); display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; overflow: auto; padding: var(--sp-24); background: var(--bg-main); color: var(--text); }
.mi-welcome-lang { position: absolute; top: var(--sp-16); right: var(--sp-16); z-index: var(--z-raised); }
.mi-welcome-body { position: relative; z-index: var(--z-raised); width: 960px; max-width: 100%; display: flex; flex-direction: column; gap: var(--sp-12); }
.mi-welcome-hello { margin: 0; display: flex; align-items: center; gap: var(--sp-8); font-size: var(--fs-display); font-weight: var(--fw-strong); letter-spacing: -0.01em; color: var(--text); }
.mi-welcome-wave { display: inline-block; font-size: var(--fs-display); line-height: var(--lh-none); transform-origin: 70% 75%; animation: mi-welcome-wave 900ms ease-in-out 500ms 1 both; }
.mi-welcome h1 { margin: 0; font-size: var(--fs-title); font-weight: var(--fw-strong); letter-spacing: -0.01em; }
.mi-welcome-lead { margin: 0; max-width: 720px; font-size: var(--fs-body); line-height: var(--lh-body); color: var(--text-muted); }
.mi-welcome-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-8); margin: var(--sp-4) 0; }
.mi-welcome-part { display: flex; gap: var(--sp-8); padding: var(--sp-8) var(--sp-12); border: 1px solid var(--bd); border-radius: var(--r-lg); background: var(--bg-card); }
.mi-welcome-icon { flex: none; display: inline-grid; place-items: center; width: 24px; height: 24px; color: var(--text); }
.mi-welcome-part strong { font-size: var(--fs-body); font-weight: var(--fw-strong); }
.mi-welcome-part p { margin: var(--sp-2) 0 0; font-size: var(--fs-small); line-height: var(--lh-snug); color: var(--text-muted); }
.mi-welcome-actions { display: flex; gap: var(--sp-8); }
.mi-welcome-credit { margin: var(--sp-4) 0 0; }
@media (max-width: 860px) { .mi-welcome-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 560px) { .mi-welcome-grid { grid-template-columns: minmax(0, 1fr); } }
/* Entrada em sequência: cada bloco sobe um pouco e aparece, um depois do outro. O componente é montado de novo a cada abertura, então a animação se repete. */
.mi-in { animation: mi-welcome-in 400ms ease-out both; animation-delay: calc(var(--i, 0) * 60ms); }
@keyframes mi-welcome-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes mi-welcome-wave { 0%, 100% { transform: rotate(0); } 15% { transform: rotate(16deg); } 30% { transform: rotate(-10deg); } 45% { transform: rotate(14deg); } 60% { transform: rotate(-6deg); } 75% { transform: rotate(8deg); } }
@media (prefers-reduced-motion: reduce) { .mi-in, .mi-welcome-wave { animation: none; } }
</style>
