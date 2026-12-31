import type { Cloud9Pools } from '../../data/cloud9Pools'
import { PLAYER_ROLES, type PlayerPool, type PlayerRole } from '../../rules'

const names: Record<PlayerRole, string> = {
  top: 'C9 Top',
  jungle: 'C9 Jungle',
  mid: 'C9 Mid',
  bot: 'C9 Bot',
  support: 'C9 Support',
}

export function cloud9PlayerPools(data: Cloud9Pools): Record<PlayerRole, PlayerPool> {
  const player = (role: PlayerRole): PlayerPool => ({
    role,
    name: names[role],
    champions: data.roles[role].champions.map(({ id, level }) => ({ champion: id, level })),
  })
  return {
    top: player('top'),
    jungle: player('jungle'),
    mid: player('mid'),
    bot: player('bot'),
    support: player('support'),
  }
}

export function poolsHaveChampions(pools: Record<PlayerRole, PlayerPool>): boolean {
  return PLAYER_ROLES.some((role) => pools[role].champions.length > 0)
}
