import { teamOnTurn, turnAt, type Problem, type Series, type Team } from '../rules'

const teamName = (team: Team) => (team === 'us' ? 'Us' : 'Them')

export function problemText(problem: Problem, series: Series, gameIndex: number): string {
  if (problem.type === 'locked') {
    const action = problem.lock.kind === 'pick' ? 'Picked' : 'Banned'
    return `${action} by ${teamName(problem.lock.team)} in game ${problem.lock.gameIndex + 1}`
  }

  const game = series.games[gameIndex]!
  const turn = turnAt(problem.turnIndex)
  const action = turn.kind === 'pick' ? 'picked' : 'banned'
  return `Already ${action} by ${teamName(teamOnTurn(game, problem.turnIndex))} in this game`
}