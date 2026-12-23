/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Os controles nativos ficam em `shared/ui` (Button, IconButton, RingButton, TextField, TextArea, Select).
 * Fora dela, um `<input>`, `<select>` ou `<textarea>` novo falha este teste; um `<button>` novo também, a menos que o arquivo esteja na lista abaixo
 * com a contagem atual. A lista é de elementos que não são atuadores de formulário (linha de lista, aba, chip, célula, nó do mapa, gatilho de popover
 * com desenho próprio): subir a contagem de um arquivo pede trocar o `<button>` por um componente de `shared/ui`, ou justificar aqui.
 */
const FIELD_EXCEPTIONS: Record<string, number> = {
  'features/all-agents/components/AllAgentsView.vue': 1,
  'features/chat/components/ChatPanel.vue': 1,
}

const BUTTON_BASELINE: Record<string, number> = {
  'features/agents/components/AgentSidebar.vue': 1,
  'features/agents/components/AgentSwitcher.vue': 3,
  'features/all-agents/components/ActivityRows.vue': 1,
  'features/all-agents/components/AllAgentsView.vue': 2,
  'features/chat/components/ChatPanel.vue': 4,
  'features/console/components/ConsolePanel.vue': 2,
  'features/cycles/components/CycleControls.vue': 1,
  'features/feedback/components/FeedbackDialog.vue': 2,
  'features/help/components/TourMenu.vue': 2,
  'features/inspector/components/BeliefsPanel.vue': 1,
  'features/inspector/components/IntentionsPanel.vue': 1,
  'features/inspector/components/SourcePanel.vue': 7,
  'features/layout/components/PanelHeader.vue': 3,
  'features/lifecycle/components/LifecycleWindowView.vue': 1,
  'features/messages/components/MessagesPanel.vue': 4,
  'features/reasoning/components/GraphChip.vue': 1,
  'features/reasoning/components/GraphMore.vue': 1,
  'features/reasoning/components/ReasoningGraph.vue': 2,
  'features/search/components/SearchBox.vue': 3,
  'features/settings/components/SettingsPopover.vue': 3,
  'features/timeline/components/TimelineView.vue': 3,
  'shared/components/AgentFilter.vue': 1,
  'shared/components/AgentTag.vue': 1,
  'shared/components/AppHeader.vue': 5,
  'shared/components/CycleLink.vue': 1,
  'shared/components/EntityChip.vue': 1,
  'shared/components/MoreDialog.vue': 2,
  'shared/components/PanelSection.vue': 1,
  'shared/components/SourceChip.vue': 1,
}

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name)
    if (e.isDirectory()) return vueFiles(full)
    return e.name.endsWith('.vue') ? [full] : []
  })
}

const files = vueFiles('src').map((full) => ({ key: full.replace(/\\/g, '/').replace(/^src\//, ''), text: readFileSync(full, 'utf-8') })).filter((f) => !f.key.startsWith('shared/ui/'))
const count = (text: string, tag: string) => (text.match(new RegExp(`<${tag}\\b`, 'g')) ?? []).length

describe('controles nativos fora de shared/ui', () => {
  it('não aceita <input>, <select> nem <textarea> além das exceções listadas', () => {
    for (const f of files) {
      const n = count(f.text, 'input') + count(f.text, 'select') + count(f.text, 'textarea')
      expect(n, `${f.key}: use TextField, TextArea ou Select de shared/ui`).toBeLessThanOrEqual(FIELD_EXCEPTIONS[f.key] ?? 0)
    }
  })

  it('não aceita <button> novo além da contagem de cada arquivo', () => {
    for (const f of files) expect(count(f.text, 'button'), `${f.key}: use Button, IconButton ou RingButton de shared/ui`).toBeLessThanOrEqual(BUTTON_BASELINE[f.key] ?? 0)
  })
})
