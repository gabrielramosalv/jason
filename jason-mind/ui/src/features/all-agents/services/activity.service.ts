import { httpClient } from '@/shared/api'
import type { ApiResponse } from '@/shared/api'

export interface Activity {
  sequence: number
  timeMilliseconds: number
  agent: string
  cycle: number
  kind: 'percept_added' | 'percept_removed' | 'goal_started' | 'goal_achieved' | 'goal_failed' | 'goal_dropped' | 'subgoal_started' | 'subgoal_achieved' | 'message' | 'belief' | 'event' | 'plan' | 'intention' | 'intended_means' | 'action' | 'action_done' | 'action_failed'
  content: string
  /** Id público da entidade do evento (`b12`, `e7`, `a3`), quando ele tem uma. */
  entityId?: string | null
}

export const activityService = {
  /** Atividades do MAS, na sequência global; sem `after`, as mais recentes (as anteriores a `before`, se dado). */
  list: (after: number | null, before: number | null = null): Promise<ApiResponse<{ activities: Activity[] }>> =>
    httpClient.get<{ activities: Activity[] }>('activity', { query: { after, before, limit: 20000 } }),
}
