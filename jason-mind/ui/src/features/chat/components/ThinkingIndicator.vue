<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useLayoutStore } from '@/stores/layout.store'

/**
 * Indicador de "pensando" do chat: a cada fase um ícone com a própria animação, ligada ao que a fase diz, e um texto que
 * troca junto. Com Reduce animations ligado os ícones ficam parados e só o texto troca.
 */
defineProps<{ slow?: boolean }>()
const layout = useLayoutStore()
const PHASES = ['Thinking…', 'Reading the mental state…', 'Connecting the beliefs…', 'Writing the answer…'] as const
const PHASE_MS = 2500
const phase = ref(0)
let timer: number | undefined
const still = computed(() => layout.reduceMotion)

timer = window.setInterval(() => (phase.value = (phase.value + 1) % PHASES.length), PHASE_MS)
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<template>
  <div class="mi-think" :class="{ 'mi-think-still': still }" aria-live="polite">
    <span class="mi-think-icon">
      <Transition name="mi-think" mode="out-in">
        <svg v-if="phase === 0" key="0" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
          <path class="mi-t-big" d="M7 2C7.5 5.7 8.3 6.5 12 7C8.3 7.5 7.5 8.3 7 12C6.5 8.3 5.7 7.5 2 7C5.7 6.5 6.5 5.7 7 2Z" />
          <path class="mi-t-small" d="M13.5 10.5C13.7 12.3 14 12.6 15.8 12.8C14 13 13.7 13.3 13.5 15.1C13.3 13.3 13 13 11.2 12.8C13 12.6 13.3 12.3 13.5 10.5Z" />
        </svg>
        <svg v-else-if="phase === 1" key="1" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 4.5C7.5 3.4 5.2 3.2 2.5 3.6V13.6C5.2 13.2 7.5 13.4 9 14.5C10.5 13.4 12.8 13.2 15.5 13.6V3.6C12.8 3.2 10.5 3.4 9 4.5Z" />
          <path d="M9 4.5V14.5" />
          <path class="mi-t-line mi-t-l1" d="M4.5 6.5H7" />
          <path class="mi-t-line mi-t-l2" d="M4.5 8.6H7" />
          <path class="mi-t-line mi-t-l3" d="M11 6.5H13.5" />
          <path class="mi-t-line mi-t-l4" d="M11 8.6H13.5" />
        </svg>
        <svg v-else-if="phase === 2" key="2" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">
          <path class="mi-t-edge mi-t-e1" d="M4.5 13L9 5" pathLength="1" />
          <path class="mi-t-edge mi-t-e2" d="M9 5L14 12" pathLength="1" />
          <circle class="mi-t-node mi-t-n1" cx="4.5" cy="13" r="2" />
          <circle class="mi-t-node mi-t-n2" cx="9" cy="5" r="2" />
          <circle class="mi-t-node mi-t-n3" cx="14" cy="12" r="2" />
        </svg>
        <svg v-else key="3" viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
          <g class="mi-t-pencil"><path d="M10.5 3.5L13.5 6.5L7 13L3.8 13.7L4.5 10.5Z" /><path d="M9 5L12 8" /></g>
          <path class="mi-t-trace" d="M3.5 16H14.5" pathLength="1" />
        </svg>
      </Transition>
    </span>
    <Transition name="mi-think" mode="out-in">
      <span :key="phase" class="mi-think-text">{{ PHASES[phase] }}</span>
    </Transition>
    <small v-if="slow" class="mi-think-slow">the first call can take up to 40 s</small>
  </div>
</template>

<style scoped>
.mi-think { display: flex; align-items: center; gap: var(--sp-8); padding: var(--sp-8) var(--sp-4); color: var(--c-8a8f99); }
.mi-think-icon { display: inline-grid; place-items: center; width: 20px; height: 20px; color: var(--accent); }
.mi-think-slow { margin-left: var(--sp-4); font-size: 10.5px; opacity: 0.8; }
.mi-think-text { display: inline-block; min-width: 26ch; }
.mi-fade-enter-active, .mi-fade-leave-active { transition: opacity 0.25s ease; }
.mi-fade-enter-from, .mi-fade-leave-to { opacity: 0; }
.mi-think-enter-active, .mi-think-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.mi-think-enter-from { opacity: 0; transform: scale(1.35); }
.mi-think-leave-to { opacity: 0; transform: scale(0.65); }

.mi-t-big { transform-box: fill-box; transform-origin: center; animation: mi-big 1.6s ease-in-out infinite; }
.mi-t-small { transform-box: fill-box; transform-origin: center; animation: mi-twinkle 1.6s ease-in-out infinite 0.5s; }
@keyframes mi-big { 0%, 100% { transform: scale(0.85) rotate(-12deg); } 50% { transform: scale(1) rotate(12deg); } }
@keyframes mi-twinkle { 0%, 100% { opacity: 0.25; transform: scale(0.6); } 50% { opacity: 1; transform: scale(1.1); } }

.mi-t-line { opacity: 0.2; animation: mi-read 1.6s ease-in-out infinite; }
.mi-t-l1 { animation-delay: 0s; }
.mi-t-l2 { animation-delay: 0.2s; }
.mi-t-l3 { animation-delay: 0.4s; }
.mi-t-l4 { animation-delay: 0.6s; }
@keyframes mi-read { 0%, 100% { opacity: 0.2; } 30%, 60% { opacity: 1; } }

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
.mi-think-still .mi-think-enter-active, .mi-think-still .mi-think-leave-active, .mi-think-still .mi-fade-enter-active, .mi-think-still .mi-fade-leave-active { transition: none; }
</style>
