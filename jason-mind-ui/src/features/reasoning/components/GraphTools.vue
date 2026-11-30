<script setup lang="ts">
import { ref, watch } from 'vue'
import { useVueFlow } from '@xyflow/vue'
import { Icon } from '@/shared/ui'

/** Zoom e enquadramento do grafo. Fica dentro do VueFlow porque `useVueFlow` só enxerga o grafo do ancestral. */
const root = ref<HTMLElement | null>(null)
const props = defineProps<{ signature: string; hold?: boolean; follow?: boolean; focus?: string[] }>()
const { zoomIn, zoomOut, fitView, setCenter, getInternalNode, viewport, onNodesInitialized } = useVueFlow()

/** O zoom do enquadramento do grafo inteiro: abaixo disto o grafo é grande e o texto não se lê de longe. */
let fitZoom = 1
const LARGE_BELOW = 0.9
const GLIDE_MS = 350
/** O zoom que o acompanhamento aplicou por último, e o zoom que a pessoa escolheu depois dele (que passa a valer nos próximos quadros). */
let autoZoom: number | null = null
let keepZoom: number | null = null
/** Enquadra o grafo inteiro; `smooth` desliza até lá (a primeira vez entra já enquadrado). */
const fit = async (smooth = true) => {
  await fitView({ padding: 0.12, maxZoom: 1.1, duration: smooth ? GLIDE_MS : 0 })
  if (smooth) await new Promise((r) => window.setTimeout(r, GLIDE_MS + 30))
  fitZoom = viewport.value.zoom
  autoZoom = null
  keepZoom = null
}
/** O botão de enquadrar durante o Step by Step é uma escolha da pessoa: os próximos quadros mantêm esse zoom. */
const fitByUser = async () => {
  await fit()
  if (props.follow) keepZoom = viewport.value.zoom
}
// enquadra ao abrir e quando o grafo é outro; o resto (o Flow acendendo chips) não mexe no zoom nem na posição da pessoa
let pending = true
onNodesInitialized(() => {
  if (!pending) return
  pending = false
  void fit(false)
})
watch(
  () => props.signature,
  () => {
    // com o Flow aberto, andar de ciclo mantém o enquadramento da pessoa
    if (props.hold) return
    pending = false
    window.setTimeout(() => void fit(), 60)
  },
)

/**
 * O Flow acompanha o quadro: num grafo grande dá zoom nos nós do quadro; num que cabe inteiro só leva o quadro para dentro
 * da tela quando ele sai dela, sem mudar o zoom da pessoa.
 */
/** Espera os nós do quadro existirem e serem medidos: num grafo novo (outro ciclo) eles demoram um pouco para chegar. */
async function focusNodes() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const nodes = (props.focus ?? []).map((id) => getInternalNode(id)).filter((n) => !!n && (n.measured.width ?? 0) > 0)
    if (nodes.length && nodes.length === props.focus?.length) return nodes
    await new Promise((r) => window.setTimeout(r, 60))
  }
  return []
}

async function followFocus() {
  if (!props.follow || !props.focus?.length) return
  const nodes = await focusNodes()
  if (!nodes.length) return
  const left = Math.min(...nodes.map((n) => n!.internals.positionAbsolute.x))
  const top = Math.min(...nodes.map((n) => n!.internals.positionAbsolute.y))
  const right = Math.max(...nodes.map((n) => n!.internals.positionAbsolute.x + (n!.measured.width ?? 0)))
  const bottom = Math.max(...nodes.map((n) => n!.internals.positionAbsolute.y + (n!.measured.height ?? 0)))
  const box = root.value?.closest<HTMLElement>('.vue-flow') ?? null
  const width = box?.clientWidth ?? 0
  const height = box?.clientHeight ?? 0
  // zoom diferente do que o acompanhamento aplicou: foi a pessoa (roda, botões); isso vale para os próximos quadros
  if (Math.abs(viewport.value.zoom - (autoZoom ?? fitZoom)) > 0.01) keepZoom = viewport.value.zoom
  if (keepZoom !== null) {
    await setCenter((left + right) / 2, (top + bottom) / 2, { zoom: keepZoom, duration: GLIDE_MS })
    autoZoom = keepZoom
    return
  }
  if (fitZoom < LARGE_BELOW) {
    // zoom moderado: 2,7 vezes o enquadramento, entre 0,62 e 0,9, e sem passar do que cabe na tela com folga
    const wanted = Math.min(0.9, Math.max(0.62, fitZoom * 2.7))
    const fits = Math.min(width / Math.max(1, right - left), height / Math.max(1, bottom - top)) * 0.8
    await setCenter((left + right) / 2, (top + bottom) / 2, { zoom: Math.min(wanted, fits), duration: GLIDE_MS })
    autoZoom = Math.min(wanted, fits)
    return
  }
  const { x, y, zoom } = viewport.value
  const margin = 24
  const inside = left * zoom + x >= margin && top * zoom + y >= margin && right * zoom + x <= width - margin && bottom * zoom + y <= height - margin
  if (!inside) await setCenter((left + right) / 2, (top + bottom) / 2, { zoom, duration: GLIDE_MS })
}

// sair do Step by Step devolve o zoom ao enquadramento do grafo inteiro
watch(() => props.follow, (on, was) => { if (was && !on) void fit() ; if (on) { autoZoom = null; keepZoom = null } })
watch(() => props.focus?.join('|'), () => void followFocus())
// outro ciclo com o Step by Step aberto: enquadra o grafo novo (para saber se ele é grande) e acompanha o quadro
watch(
  () => props.signature,
  async () => {
    if (!props.hold || !props.follow) return
    await focusNodes()
    await fit()
    await followFocus()
  },
)
</script>

<template>
  <div ref="root" class="mi-gzoom">
    <div class="mi-zoombox" role="group" aria-label="Zoom" style="opacity: 1">
      <button type="button" class="mi-zbtn" title="Fit to view" aria-label="Fit to view" @click="fitByUser()"><Icon name="fit" /></button>
      <button type="button" class="mi-zbtn" title="Zoom out" aria-label="Zoom out" @click="zoomOut({ duration: 250 })"><Icon name="minimize" /></button>
      <button type="button" class="mi-zbtn" title="Zoom in" aria-label="Zoom in" @click="zoomIn({ duration: 250 })"><Icon name="zoom-in" /></button>
    </div>
    <slot />
  </div>
</template>
