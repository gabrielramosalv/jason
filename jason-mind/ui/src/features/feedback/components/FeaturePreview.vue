<script setup lang="ts">
import StatusDot from '@/shared/components/StatusDot.vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Icon } from '@/shared/ui'
import ActivityPreview from './previews/ActivityPreview.vue'
import AgentsScene from './previews/AgentsScene.vue'
import BeiPreview from './previews/BeiPreview.vue'
import CodePreview from './previews/CodePreview.vue'
import ConsolePreview from './previews/ConsolePreview.vue'
import LifecyclePreview from './previews/LifecyclePreview.vue'
import MessagesPreview from './previews/MessagesPreview.vue'
import ReasoningPreview from './previews/ReasoningPreview.vue'
import SearchPreview from './previews/SearchPreview.vue'
import TimelinePreview from './previews/TimelinePreview.vue'
import { AGENTS } from './previews/sample'

/**
 * Cada funcionalidade reconstruída com os chips, ícones e estilos do app, sobre dados de exemplo, só para quem avalia
 * reconhecer do que se trata. Desenhada em 640×360 e escalada para o espaço que houver; não recebe cliques nem foco.
 */
defineProps<{ feature: string; label: string }>()

const frame = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const scale = ref(1)
/** A altura acompanha o conteúdo de cada prévia, para não sobrar vazio nem cortar nada. */
const height = ref(360)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(() => {
    scale.value = frame.value!.clientWidth / 640
    height.value = stage.value!.offsetHeight
  })
  observer.observe(frame.value!)
  observer.observe(stage.value!)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="frame" class="mi-preview" role="img" :aria-label="label" :style="{ height: `${height * scale + 2}px` }">
    <div ref="stage" class="mi-stage" inert :style="{ transform: `scale(${scale})` }">
      <div v-if="feature === 'general'" class="mi-card-frame" style="display: flex; flex-direction: column; height: 340px">
        <div style="display: flex; align-items: center; gap: var(--sp-12); padding: var(--sp-8) var(--sp-12); border-bottom: 1px solid var(--bd)">
          <span style="color: var(--text-muted)">Mind Inspector</span><b>miners</b><span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-16)"><Icon name="help" /><span style="width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--text-muted); opacity: var(--op-dim)" /><Icon name="settings" /></span>
        </div>
        <div style="flex: 1 1 0; min-height: 0; display: flex">
          <div style="display: flex; flex-direction: column; gap: var(--sp-16); padding: var(--sp-12); border-right: 1px solid var(--bd)"><span style="display: inline-grid; place-items: center; margin: calc(var(--sp-4) * -1); padding: var(--sp-4); border-radius: var(--r-md); background: var(--sel-hover)"><Icon name="all-agents" /></span><Icon name="agents" /><Icon name="timeline-off" /><span style="margin-top: auto"><Icon name="feedback" /></span></div>
          <div style="width: 120px; padding: var(--sp-8); border-right: 1px solid var(--bd); display: flex; flex-direction: column; gap: var(--sp-12)">
            <span v-for="a in AGENTS" :key="a.name" style="display: flex; align-items: center; gap: var(--sp-8)"><StatusDot :color="a.name === 'leader' ? 'var(--warn)' : 'var(--ok)'" />{{ a.name }}<span style="margin-left: auto; display: inline-flex; align-items: center; gap: var(--sp-4); color: var(--text-muted); font-size: var(--fs-small)"><Icon name="cycle" />{{ a.name === 'leader' ? 923 : 74164 }}</span></span>
          </div>
          <div style="flex: 1 1 0; min-width: 0; position: relative; overflow: hidden"><div style="width: 134%; height: 134%; transform: scale(0.746); transform-origin: 0 0"><AgentsScene /></div></div>
          <div style="display: flex; flex-direction: column; gap: var(--sp-16); padding: var(--sp-12); border-left: 1px solid var(--bd)"><Icon name="console" /><Icon name="event" /><span style="margin-top: auto"><Icon name="reset-layout" /></span></div>
        </div>
      </div>
      <div v-else-if="feature === 'all-agents'" class="mi-card-frame" style="height: 340px"><AgentsScene /></div>
      <div v-else-if="feature === 'cycle'" style="width: 920px; zoom: 0.6696; display: flex; flex-direction: column; gap: var(--sp-8)">
        <div style="display: flex; align-items: center; justify-content: center; gap: var(--sp-16); height: 26px; flex: 0 0 auto"><b style="margin-right: auto; padding-left: var(--sp-8)">miner1</b><Icon name="first" /><Icon name="previous" /><Icon name="next" /><Icon name="last" /><span style="margin-right: auto"><Icon name="cycle" /> 14284 / 14315</span></div>
        <div style="display: grid; grid-template-columns: 480px 1fr; gap: var(--sp-8)"><CodePreview /><BeiPreview /></div>
        <ReasoningPreview />
      </div>
      <TimelinePreview v-else-if="feature === 'timeline'" />
      <BeiPreview v-else-if="feature === 'bei'" />
      <ReasoningPreview v-else-if="feature === 'reasoning'" />
      <LifecyclePreview v-else-if="feature === 'lifecycle'" />
      <MessagesPreview v-else-if="feature === 'messages'" />
      <ConsolePreview v-else-if="feature === 'console'" />
      <CodePreview v-else-if="feature === 'code'" />
      <ActivityPreview v-else-if="feature === 'activity'" />
      <SearchPreview v-else-if="feature === 'search'" />
    </div>
  </div>
</template>

<style scoped>
.mi-preview {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: var(--r-lg);
  background: var(--bg-main);
  border: 1px solid var(--bd);
}
/* a mesma margem nas doze */
.mi-stage {
  position: absolute;
  top: 0;
  left: 0;
  box-sizing: border-box;
  width: 640px;
  padding: var(--sp-12);
  transform-origin: 0 0;
  pointer-events: none;
  user-select: none;
  font-size: var(--fs-body);
  line-height: var(--lh-snug);
}
.mi-card-frame {
  overflow: hidden;
  border: 1px solid var(--bd);
  border-radius: var(--r-lg);
}
</style>
