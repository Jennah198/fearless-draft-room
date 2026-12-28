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

export function mostUrgentPoolProblem(
  cells: readonly PoolHealthCell[],
  series: Series,
): PoolHealthProblem | null {
  const completedGames = new Set<number>()
  for (const gameIndex of new Set(cells.map((cell) => cell.gameIndex))) {
    const game = series.games[gameIndex]
    if (!game) continue

    const ourPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us' ? [turnIndex] : [],
    )
    if (ourPickTurns.every((turnIndex) => game.draft[turnIndex] !== null)) {
      completedGames.add(gameIndex)
    }
  }

  const problems = cells.filter(
    (cell): cell is PoolHealthCell & { result: PoolHealthResult & { state: 'low' | 'out' } } =>
      (cell.result.state === 'low' || cell.result.state === 'out') && !completedGames.has(cell.gameIndex),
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
