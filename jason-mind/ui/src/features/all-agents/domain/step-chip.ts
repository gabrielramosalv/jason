import type { IconName } from '@/shared/ui'

/** Um evento de um passo, como o `EntityChip` o mostra. */
export interface StepChip {
  type: string
  label: string
  /** Quem falou com quem, numa mensagem. */
  prefix?: string
  /** O que aconteceu, depois do nome. */
  suffix?: string
  icon?: IconName
  /** Id da entidade, para o clique abrir o Life cycle dela. */
  id?: string | null
  /** O agente dono da entidade. */
  agent?: string
}
