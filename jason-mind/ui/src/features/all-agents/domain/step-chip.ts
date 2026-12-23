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

/** Junta os chips iguais num só, com a contagem depois do nome. */
export function groupRepeated(chips: StepChip[]): StepChip[] {
  const groups = new Map<string, { chip: StepChip; count: number }>()
  for (const chip of chips) {
    const key = JSON.stringify([chip.type, chip.prefix, chip.label, chip.suffix])
    const group = groups.get(key)
    if (group) group.count++
    else groups.set(key, { chip, count: 1 })
  }
  return [...groups.values()].map(({ chip, count }) => (count > 1 ? { ...chip, label: `${chip.label} ×${count}` } : chip))
}
