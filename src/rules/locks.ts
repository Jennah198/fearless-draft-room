import { teamOnTurn, turnAt, type TurnKind } from './draftOrder'
import { gameAt } from './series'
import type { ChampionId, FearlessMode, Series, Team } from './types'

/** Why a champion is locked, so the board can say "picked by them in game 2". */
export interface Lock {
  champion: ChampionId
  gameIndex: number
  team: Team
  kind: TurnKind
}

function carriesOver(mode: FearlessMode, forTeam: Team, by: Team, kind: TurnKind): boolean {
  switch (mode) {
    case 'hard':
      return kind === 'pick'
    case 'soft':
      return kind === 'pick' && by === forTeam
    case 'ironman':
      return true
    case 'off':
      return false
  }
}

/**
 * The champions `team` can't pick in a game because of the games before it.
 * Each keeps its earliest cause.
 */
export function locksFor(
  series: Series,
  gameIndex: number,
  team: Team,
): ReadonlyMap<ChampionId, Lock> {
  gameAt(series, gameIndex)
  const locks = new Map<ChampionId, Lock>()

  series.games.slice(0, gameIndex).forEach((game, earlierIndex) => {
    game.draft.forEach((champion, turnIndex) => {
      if (champion === null || locks.has(champion)) return
      const by = teamOnTurn(game, turnIndex)
      const { kind } = turnAt(turnIndex)
      if (carriesOver(series.mode, team, by, kind)) {
        locks.set(champion, { champion, gameIndex: earlierIndex, team: by, kind })
      }
    })
  })

  return locks
}
