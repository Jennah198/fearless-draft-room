/** Data Dragon's champion id, such as "Ahri" or "MonkeyKing". */
export type ChampionId = string

/** The coach's own team and the opponent. Stable all series, unlike sides. */
export type Team = 'us' | 'them'

/**
 * Which earlier champions are locked in later games:
 * - hard: every champion either team picked, for both teams (the pro format)
 * - soft: only the champions a team picked itself; the opponent may still use them
 * - ironman: every pick and every ban, for both teams
 * - off: a normal series, nothing carries over
 */
export type FearlessMode = 'hard' | 'soft' | 'ironman' | 'off'

export type BestOf = 3 | 5

/**
 * One game's draft. Since 2026 a team chooses either its side or its place in
 * the pick order, so `blueSide` and `firstPick` are independent.
 */
export interface Game {
  blueSide: Team
  firstPick: Team
  /** One entry per turn in DRAFT_ORDER; null is a turn not filled in. */
  draft: readonly (ChampionId | null)[]
}

/** Locks are never stored: they are worked out from the games every time. */
export interface Series {
  bestOf: BestOf
  mode: FearlessMode
  /** Up to five games, retaining games four and five when the view is best-of-three. */
  games: readonly Game[]
}
