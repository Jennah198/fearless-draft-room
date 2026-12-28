import { findProblem, type Problem } from './placement'
import type { ChampionId, Series } from './types'

export interface Conflict {
  gameIndex: number
  turnIndex: number
  champion: ChampionId
  problem: Problem
}

/**
 * Every filled turn that breaks the rules. Correcting game one, switching the
 * Fearless mode or changing who has first pick can make a later game illegal.
 * The coach's entries are kept and reported here, never deleted for them.
 */
export function findConflicts(series: Series): Conflict[] {
  return series.games.flatMap((game, gameIndex) =>
    game.draft.flatMap((champion, turnIndex) => {
      if (champion === null) return []
      const problem = findProblem(series, gameIndex, turnIndex, champion)
      return problem ? [{ gameIndex, turnIndex, champion, problem }] : []
    }),
  )
}
