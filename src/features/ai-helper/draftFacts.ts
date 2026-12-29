import { DRAFT_ORDER, PLAYER_ROLES, poolHealth, teamOnTurn } from '../../rules'
import type { ChampionId, PlayerPool, PlayerRole, Series, Team } from '../../rules'

export interface DraftFacts {
  gameNumber: number
  bestOf: 3 | 5
  mode: Series['mode']
  ourSide: 'blue' | 'red'
  firstPick: Team
  draft: Record<Team, { bans: ChampionId[]; picks: ChampionId[] }>
  roles: Record<PlayerRole, { comfort: ChampionId[]; playable: ChampionId[] }>
}

/** Builds anonymized, current-game facts for the AI helper. */
export function draftFacts(
  series: Series,
  gameIndex: number,
  pools: Record<PlayerRole, PlayerPool>,
): DraftFacts {
  const game = series.games[gameIndex]
  if (!game) throw new RangeError(`No game ${gameIndex} in this series`)

  const draft: DraftFacts['draft'] = {
    us: { bans: [], picks: [] },
    them: { bans: [], picks: [] },
  }
  const ownPicks = new Set<ChampionId>()

  DRAFT_ORDER.forEach((turn, turnIndex) => {
    const champion = game.draft[turnIndex]
    if (champion === null || champion === undefined) return

    const team = teamOnTurn(game, turnIndex)
    draft[team][turn.kind === 'ban' ? 'bans' : 'picks'].push(champion)
    if (team === 'us' && turn.kind === 'pick') ownPicks.add(champion)
  })

  const roles = Object.fromEntries(PLAYER_ROLES.map((role) => {
    const available = poolHealth(series, gameIndex, pools[role]).available
      .filter(({ champion }) => !ownPicks.has(champion))
    return [role, {
      comfort: available.filter(({ level }) => level === 'comfort').map(({ champion }) => champion),
      playable: available.filter(({ level }) => level === 'playable').map(({ champion }) => champion),
    }]
  })) as DraftFacts['roles']

  return {
    gameNumber: gameIndex + 1,
    bestOf: series.bestOf,
    mode: series.mode,
    ourSide: game.blueSide === 'us' ? 'blue' : 'red',
    firstPick: game.firstPick,
    draft,
    roles,
  }
}