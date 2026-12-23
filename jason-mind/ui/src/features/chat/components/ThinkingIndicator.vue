<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/shared/i18n'
import { useLayoutStore } from '@/stores/layout.store'

/**
 * Indicador de "pensando" do chat: a cada fase um ícone com a própria animação, ligada ao que a fase diz, e um texto que
 * troca junto. Com Reduce animations ligado os ícones ficam parados e só o texto troca.
 */
const props = defineProps<{ phase: 'context' | 'thinking' | 'tool'; subject?: string }>()
const layout = useLayoutStore()
const still = computed(() => layout.reduceMotion)
/** Cada estado real da resposta tem o seu ícone animado: o livro (contexto), as faíscas (modelo), o grafo (consulta). */
const icon = computed(() => (props.phase === 'context' ? 1 : props.phase === 'tool' ? 2 : 0))
const text = computed(() => (props.phase === 'context' ? t('chat.thinking.context') : props.phase === 'tool' ? t('chat.thinking.tool', { subject: props.subject ?? t('chat.thinking.mindApi') }) : t('chat.thinking.default')))
</script>

<template>
  <div class="mi-think" :class="{ 'mi-think-still': still }" aria-live="polite">
    <span class="mi-think-icon">
      <Transition name="mi-fade" mode="out-in">
        <svg v-if="icon === 0" key="0" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
          <path class="mi-t-big" d="M7 2C7.5 5.7 8.3 6.5 12 7C8.3 7.5 7.5 8.3 7 12C6.5 8.3 5.7 7.5 2 7C5.7 6.5 6.5 5.7 7 2Z" />
          <path class="mi-t-small" d="M13.5 10.5C13.7 12.3 14 12.6 15.8 12.8C14 13 13.7 13.3 13.5 15.1C13.3 13.3 13 13 11.2 12.8C13 12.6 13.3 12.3 13.5 10.5Z" />
        </svg>
        <svg v-else-if="icon === 1" key="1" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 4.5C7.5 3.4 5.2 3.2 2.5 3.6V13.6C5.2 13.2 7.5 13.4 9 14.5C10.5 13.4 12.8 13.2 15.5 13.6V3.6C12.8 3.2 10.5 3.4 9 4.5Z" />
          <path d="M9 4.5V14.5" />
          <path class="mi-t-line mi-t-l1" d="M4.5 6.5H7" />
          <path class="mi-t-line mi-t-l2" d="M4.5 8.6H7" />
          <path class="mi-t-line mi-t-l3" d="M11 6.5H13.5" />
          <path class="mi-t-line mi-t-l4" d="M11 8.6H13.5" />
        </svg>
        <svg v-else-if="icon === 2" key="2" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">
          <path class="mi-t-edge mi-t-e1" d="M4.5 13L9 5" pathLength="1" />
          <path class="mi-t-edge mi-t-e2" d="M9 5L14 12" pathLength="1" />
          <circle class="mi-t-node mi-t-n1" cx="4.5" cy="13" r="2" />
          <circle class="mi-t-node mi-t-n2" cx="9" cy="5" r="2" />
          <circle class="mi-t-node mi-t-n3" cx="14" cy="12" r="2" />
        </svg>
      </Transition>
    </span>
    <Transition name="mi-fade" mode="out-in">
      <span :key="text" class="mi-think-text">{{ text }}</span>
    </Transition>
  </div>
</template>

<style scoped>
.mi-think { display: flex; align-items: center; gap: var(--sp-8); padding: var(--sp-8) var(--sp-4); color: var(--text-muted); }
.mi-think-icon { display: inline-grid; place-items: center; width: 20px; height: 20px; color: var(--text-muted); }
.mi-think-text { display: inline-block; min-width: 26ch; }
.mi-fade-enter-active, .mi-fade-leave-active { transition: opacity var(--dur) var(--ease); }
.mi-fade-enter-from, .mi-fade-leave-to { opacity: 0; }

.mi-t-big { transform-box: fill-box; transform-origin: center; animation: mi-big 1.6s ease-in-out infinite; }
.mi-t-small { transform-box: fill-box; transform-origin: center; animation: mi-twinkle 1.6s ease-in-out infinite 0.5s; }
@keyframes mi-big { 0%, 100% { transform: scale(0.85) rotate(-12deg); } 50% { transform: scale(1) rotate(12deg); } }
@keyframes mi-twinkle { 0%, 100% { opacity: var(--op-faint); transform: scale(0.6); } 50% { opacity: 1; transform: scale(1.1); } }

.mi-t-line { opacity: var(--op-faint); animation: mi-read 1.6s ease-in-out infinite; }
.mi-t-l1 { animation-delay: 0s; }
.mi-t-l2 { animation-delay: 0.2s; }
.mi-t-l3 { animation-delay: 0.4s; }
.mi-t-l4 { animation-delay: 0.6s; }
@keyframes mi-read { 0%, 100% { opacity: var(--op-faint); } 30%, 60% { opacity: 1; } }

.mi-t-edge { stroke-dasharray: 1; stroke-dashoffset: 1; animation: mi-draw 2s ease-in-out infinite; }
.mi-t-e2 { animation-delay: 0.7s; }
.mi-t-node { transform-box: fill-box; transform-origin: center; animation: mi-node 2s ease-in-out infinite; }
.mi-t-n2 { animation-delay: 0.6s; }
.mi-t-n3 { animation-delay: 1.3s; }
@keyframes mi-draw { 0% { stroke-dashoffset: 1; } 40%, 85% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 1; } }
@keyframes mi-node { 0%, 100% { transform: scale(0.85); } 20% { transform: scale(1.2); } 40% { transform: scale(1); } }

.mi-t-pencil { animation: mi-write 1.6s ease-in-out infinite; }
.mi-t-trace { stroke-dasharray: 1; stroke-dashoffset: 1; animation: mi-trace 1.6s ease-in-out infinite; }
@keyframes mi-write { 0%, 100% { transform: translateX(-2px); } 50% { transform: translateX(2px); } }
@keyframes mi-trace { 0% { stroke-dashoffset: 1; } 55%, 100% { stroke-dashoffset: 0; } }

.mi-think-still .mi-t-big, .mi-think-still .mi-t-small, .mi-think-still .mi-t-line, .mi-think-still .mi-t-edge, .mi-think-still .mi-t-node,
.mi-think-still .mi-t-pencil, .mi-think-still .mi-t-trace { animation: none; }
.mi-think-still .mi-t-line { opacity: 1; }
.mi-think-still .mi-t-edge, .mi-think-still .mi-t-trace { stroke-dashoffset: 0; }
.mi-think-still .mi-fade-enter-active, .mi-think-still .mi-fade-leave-active { transition: none; }
</style>
