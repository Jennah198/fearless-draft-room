import { teamOnTurn, turnAt } from './draftOrder'
import { locksFor } from './locks'
import { gameAt } from './series'
import type { ChampionId, Series, Team } from './types'

export type PoolLevel = 'comfort' | 'playable'

export const PLAYER_ROLES = ['top', 'jungle', 'mid', 'bot', 'support'] as const
export type PlayerRole = (typeof PLAYER_ROLES)[number]

export interface PoolEntry {
  champion: ChampionId
  level: PoolLevel
}

export interface PlayerPool {
  role: PlayerRole
  name: string
  champions: readonly PoolEntry[]
}

export type PoolHealthReason =
  | { kind: 'lock'; gameIndex: number; team: Team; turnKind: 'ban' | 'pick' }
  | { kind: 'ban'; gameIndex: number; team: Team; turnIndex: number }
  | { kind: 'opponent-pick'; gameIndex: number; team: Team; turnIndex: number }

export interface UnavailablePoolEntry extends PoolEntry {
  reason: PoolHealthReason
}

export type PoolHealthState = 'ok' | 'low' | 'out' | 'not set'

export interface PoolHealthResult {
  available: readonly PoolEntry[]
  unavailable: readonly UnavailablePoolEntry[]
  counts: { comfort: number; playable: number }
  state: PoolHealthState
}

/** Classifies a player's pool for one game without changing the saved draft or pool. */
export function poolHealth(
  series: Series,
  gameIndex: number,
  player: PlayerPool,
): PoolHealthResult {
  const game = gameAt(series, gameIndex)
  const locks = locksFor(series, gameIndex, 'us')
  const currentReasons = new Map<ChampionId, PoolHealthReason>()

  game.draft.forEach((champion, turnIndex) => {
    if (champion === null || currentReasons.has(champion)) return
    const turn = turnAt(turnIndex)
    const team = teamOnTurn(game, turnIndex)
    if (turn.kind === 'ban') {
      currentReasons.set(champion, { kind: 'ban', gameIndex, team, turnIndex })
    } else if (team === 'them') {
      currentReasons.set(champion, { kind: 'opponent-pick', gameIndex, team, turnIndex })
    }
  })

  const available: PoolEntry[] = []
  const unavailable: UnavailablePoolEntry[] = []
  const counts = { comfort: 0, playable: 0 }

  player.champions.forEach((entry) => {
    const lock = locks.get(entry.champion)
    const reason: PoolHealthReason | undefined = lock
      ? { kind: 'lock', gameIndex: lock.gameIndex, team: lock.team, turnKind: lock.kind }
      : currentReasons.get(entry.champion)

    if (reason) {
      unavailable.push({ ...entry, reason })
      return
    }

    available.push(entry)
    counts[entry.level] += 1
  })

  const comfortEntered = player.champions.some((entry) => entry.level === 'comfort')
  const state: PoolHealthState = !comfortEntered
    ? 'not set'
    : counts.comfort === 0
      ? 'out'
      : counts.comfort === 1
        ? 'low'
        : 'ok'

  return { available, unavailable, counts, state }
}
