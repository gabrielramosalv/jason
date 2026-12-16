/** Dados de exemplo fixos das prévias: nada vem da API nem da sessão aberta. */
export interface SampleAgent {
  name: string
  hue: number
  x: number
  y: number
  /** Para onde o olho está virado, em graus. */
  gaze: number
  goal?: string
  log?: string
}

export const AGENTS: SampleAgent[] = [
  { name: 'leader', hue: 150, x: 330, y: 96, gaze: 150 },
  { name: 'miner1', hue: 45, x: 500, y: 170, gaze: 210, goal: '!around(0,6)', log: 'in Q2 to 0×6' },
  { name: 'miner2', hue: 185, x: 370, y: 255, gaze: 250, goal: '!around(34,4)', log: 'in Q3 to 34×4' },
  { name: 'miner3', hue: 320, x: 165, y: 225, gaze: 340, goal: '!around(16,17)', log: 'in Q1 to 16×17' },
  { name: 'miner4', hue: 95, x: 170, y: 105, gaze: 20, goal: '!around(34,33)', log: 'in Q3 to 34×33' },
]
export const agentColor = (hue: number) => `hsl(${hue} 68% 48%)`
