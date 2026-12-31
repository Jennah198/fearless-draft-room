import { describe, expect, it } from 'vitest'
import { PLAYER_ROLES } from '../rules'
import { CHAMPIONS } from './champions'
import { cloud9Pools } from './cloud9Pools'

describe('Cloud9 pool totals', () => {
  it('contains all five roles and valid champion results', () => {
    const knownIds = new Set(CHAMPIONS.map((champion) => champion.id))
    expect(Object.keys(cloud9Pools.roles).sort()).toEqual([...PLAYER_ROLES].sort())
    expect(cloud9Pools.source).toBe('Match data provided by GRID')
    expect(cloud9Pools.firstMatchDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(cloud9Pools.lastMatchDate >= cloud9Pools.firstMatchDate).toBe(true)
    for (const role of PLAYER_ROLES) {
      const pool = cloud9Pools.roles[role]
      expect(pool.games).toBeGreaterThan(0)
      expect(pool.champions.filter((champion) => champion.level === 'comfort').length).toBeLessThanOrEqual(4)
      expect(pool.champions.filter((champion) => champion.level === 'playable').length).toBeLessThanOrEqual(4)
      for (const [index, champion] of pool.champions.entries()) {
        expect(knownIds.has(champion.id), `${role}: ${champion.id}`).toBe(true)
        expect(champion.count).toBeGreaterThanOrEqual(2)
        expect(champion.count).toBeLessThanOrEqual(pool.games)
        expect(champion.wins).toBeLessThanOrEqual(champion.count)
        expect(champion.wins).toBeLessThanOrEqual(pool.games)
        if (champion.level === 'comfort') expect(champion.count).toBeGreaterThanOrEqual(4)
        const previous = pool.champions[index - 1]
        if (previous) {
          expect(previous.count >= champion.count).toBe(true)
          if (previous.count === champion.count) expect(previous.id < champion.id).toBe(true)
        }
      }
    }
  })
})
