import { describe, expect, it } from 'vitest'
import { cloud9Pools } from '../../data/cloud9Pools'
import { PLAYER_ROLES } from '../../rules'
import { cloud9PlayerPools, poolsHaveChampions } from './cloud9Workflow'

describe('Cloud9 pool workflow', () => {
  it('creates independently editable pools with the five role names and levels', () => {
    const pools = cloud9PlayerPools(cloud9Pools)
    expect(PLAYER_ROLES.map((role) => pools[role].name)).toEqual([
      'C9 Top', 'C9 Jungle', 'C9 Mid', 'C9 Bot', 'C9 Support',
    ])
    for (const role of PLAYER_ROLES) {
      expect(pools[role].role).toBe(role)
      expect(pools[role].champions).toEqual(cloud9Pools.roles[role].champions.map(({ id, level }) => ({ champion: id, level })))
      expect(pools[role].champions).not.toBe(cloud9Pools.roles[role].champions)
    }
    const original = cloud9Pools.roles.top.champions[0]?.level
    pools.top.champions[0]!.level = original === 'comfort' ? 'playable' : 'comfort'
    expect(cloud9Pools.roles.top.champions[0]?.level).toBe(original)
  })

  it('detects champions in any pool, but not names alone', () => {
    const pools = cloud9PlayerPools(cloud9Pools)
    for (const role of PLAYER_ROLES) pools[role].champions = []
    expect(poolsHaveChampions(pools)).toBe(false)
    pools.support.champions = [{ champion: 'Ahri', level: 'comfort' }]
    expect(poolsHaveChampions(pools)).toBe(true)
  })
})
