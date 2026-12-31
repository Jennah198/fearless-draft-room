import type { ChampionId, PlayerRole, PoolLevel } from '../rules'
import data from './cloud9Pools.json'

export interface Cloud9Champion {
  id: ChampionId
  count: number
  wins: number
  level: PoolLevel
}

export interface Cloud9RolePool {
  games: number
  champions: readonly Cloud9Champion[]
}

export interface Cloud9Pools {
  firstMatchDate: string
  lastMatchDate: string
  source: string
  roles: Record<PlayerRole, Cloud9RolePool>
}

export const cloud9Pools: Cloud9Pools = data as Cloud9Pools
