import { championById } from '../../data/champions'
import {
  DRAFT_ORDER,
  PLAYER_ROLES,
  teamOnTurn,
  type PlayerRole,
  type PoolHealthResult,
  type Series,
} from '../../rules'

export interface PoolHealthCell {
  role: PlayerRole
  playerName: string
  gameIndex: number
  result: PoolHealthResult
}

export interface PoolHealthProblem {
  role: PlayerRole
  playerName: string
  gameIndex: number
  state: 'low' | 'out'
  remainingComfortChampion?: string
}

function completedGames(
  cells: readonly PoolHealthCell[],
  series: Series,
): Set<number> {
  const completed = new Set<number>()
  for (const gameIndex of new Set(cells.map((cell) => cell.gameIndex))) {
    const game = series.games[gameIndex]
    if (!game) continue

    const ourPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us' ? [turnIndex] : [],
    )
    if (ourPickTurns.every((turnIndex) => game.draft[turnIndex] !== null)) {
      completed.add(gameIndex)
    }
  }
  return completed
}

export function mostUrgentPoolProblem(
  cells: readonly PoolHealthCell[],
  series: Series,
): PoolHealthProblem | null {
  const completed = completedGames(cells, series)

  const problems = cells.filter(
    (cell): cell is PoolHealthCell & { result: PoolHealthResult & { state: 'low' | 'out' } } =>
      (cell.result.state === 'low' || cell.result.state === 'out') && !completed.has(cell.gameIndex),
  )

  problems.sort((a, b) =>
    a.gameIndex - b.gameIndex ||
    (a.result.state === b.result.state ? 0 : a.result.state === 'out' ? -1 : 1) ||
    PLAYER_ROLES.indexOf(a.role) - PLAYER_ROLES.indexOf(b.role),
  )

  const problem = problems[0]
  if (!problem) return null

  const result: PoolHealthProblem = {
    role: problem.role,
    playerName: problem.playerName,
    gameIndex: problem.gameIndex,
    state: problem.result.state,
  }
  if (problem.result.state === 'low') {
    const remaining = problem.result.available.find((entry) => entry.level === 'comfort')
    if (remaining) result.remainingComfortChampion = championById(remaining.champion)?.name ?? remaining.champion
  }
  return result
}

export function poolHealthHeadline(
  cells: readonly PoolHealthCell[],
  series: Series,
  hasPools: boolean,
): string | null {
  if (!hasPools) return null

  const problem = mostUrgentPoolProblem(cells, series)
  if (problem) {
    return problem.state === 'low'
      ? `${problem.playerName} is down to one comfort champion in game ${problem.gameIndex + 1}: ${problem.remainingComfortChampion ?? 'unknown champion'}.`
      : `${problem.playerName} is out of comfort champions in game ${problem.gameIndex + 1}.`
  }

  const completed = completedGames(cells, series)
  const unfinishedGames = new Set(cells
    .map((cell) => cell.gameIndex)
    .filter((gameIndex) => !completed.has(gameIndex)))
  const allPlayersReady = unfinishedGames.size > 0 && [...unfinishedGames].every((gameIndex) => {
    const gameCells = cells.filter((cell) => cell.gameIndex === gameIndex)
    return PLAYER_ROLES.every((role) => gameCells.some((cell) =>
      cell.role === role && cell.result.state === 'ok' && cell.result.counts.comfort >= 2,
    ))
  })

  return allPlayersReady
    ? 'Every player has at least two comfort champions left.'
    : 'No warnings for the pools entered so far.'
}
