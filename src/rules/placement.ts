import { otherTeam, teamOnTurn, turnAt } from './draftOrder'
import { locksFor, type Lock } from './locks'
import { gameAt } from './series'
import type { ChampionId, Series } from './types'

export type Problem =
  | { type: 'locked'; lock: Lock }
  | { type: 'already-in-draft'; turnIndex: number }

/**
 * What stops a champion going into a turn, or null if it is allowed.
 *
 * Turns can be filled in any order, so a coach can type in a finished game.
 * A ban is refused only when the champion is locked for both teams: in soft
 * Fearless, banning a champion you have used still denies it to the opponent.
 */
export function findProblem(
  series: Series,
  gameIndex: number,
  turnIndex: number,
  champion: ChampionId,
): Problem | null {
  const game = gameAt(series, gameIndex)
  const { kind } = turnAt(turnIndex)

  const usedAt = game.draft.findIndex((c, i) => c === champion && i !== turnIndex)
  if (usedAt !== -1) return { type: 'already-in-draft', turnIndex: usedAt }

  const team = teamOnTurn(game, turnIndex)
  const lock = locksFor(series, gameIndex, team).get(champion)
  if (!lock) return null
  if (kind === 'ban' && !locksFor(series, gameIndex, otherTeam(team)).has(champion)) return null
  return { type: 'locked', lock }
}

export type Placement = { ok: true; series: Series } | { ok: false; problem: Problem }

/** Puts a champion into a turn, returning a new series, or says why it can't. */
export function placeChampion(
  series: Series,
  gameIndex: number,
  turnIndex: number,
  champion: ChampionId,
): Placement {
  const problem = findProblem(series, gameIndex, turnIndex, champion)
  if (problem) return { ok: false, problem }
  return { ok: true, series: setTurn(series, gameIndex, turnIndex, champion) }
}

export function clearTurn(series: Series, gameIndex: number, turnIndex: number): Series {
  gameAt(series, gameIndex)
  turnAt(turnIndex)
  return setTurn(series, gameIndex, turnIndex, null)
}

function setTurn(
  series: Series,
  gameIndex: number,
  turnIndex: number,
  champion: ChampionId | null,
): Series {
  const games = series.games.map((game, i) =>
    i === gameIndex ? { ...game, draft: game.draft.with(turnIndex, champion) } : game,
  )
  return { ...series, games }
}
