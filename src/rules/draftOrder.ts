import type { Game, Team } from './types'

export type TurnKind = 'ban' | 'pick'

export interface Turn {
  kind: TurnKind
  /** Whether the team with first pick acts, rather than the other one. */
  first: boolean
}

const turns = (kind: TurnKind, order: string): Turn[] =>
  [...order].map((team) => ({ kind, first: team === '1' }))

/** The 20 turns of a tournament draft. 1 is the team with first pick. */
export const DRAFT_ORDER: readonly Turn[] = [
  ...turns('ban', '121212'),
  ...turns('pick', '122112'),
  ...turns('ban', '2121'),
  ...turns('pick', '2112'),
]

export const otherTeam = (team: Team): Team => (team === 'us' ? 'them' : 'us')

export function turnAt(turnIndex: number): Turn {
  const turn = DRAFT_ORDER[turnIndex]
  if (!turn) throw new RangeError(`No draft turn ${turnIndex}`)
  return turn
}

export function teamOnTurn(game: Game, turnIndex: number): Team {
  return turnAt(turnIndex).first ? game.firstPick : otherTeam(game.firstPick)
}
