import { describe, expect, it } from 'vitest'
import type { PersistStorage } from 'zustand/middleware'
import { PLAYER_ROLES, type PlayerPool } from '../rules'
import { createPoolStore } from './poolStore'
import { createSeriesStore } from './seriesStore'
import type { Series } from '../rules'

type StoredPools = { pools: Record<(typeof PLAYER_ROLES)[number], PlayerPool> }

function memoryStorage<T>() {
  const values = new Map<string, { state: T; version?: number }>()
  const storage: PersistStorage<T> = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
    removeItem: (name) => values.delete(name),
  }
  return { storage, values }
}

describe('pool store', () => {
  it('starts with five named, role-keyed empty pools in role order', () => {
    const store = createPoolStore(memoryStorage<StoredPools>().storage)
    const pools = store.getState().pools

    expect(Object.keys(pools)).toEqual(PLAYER_ROLES)
    expect(PLAYER_ROLES.map((role) => pools[role].name)).toEqual([
      'Top', 'Jungle', 'Mid', 'Bot', 'Support',
    ])
    expect(PLAYER_ROLES.every((role) => pools[role].champions.length === 0)).toBe(true)
  })

  it('renames players and adds or updates an entry without duplicates', () => {
    const store = createPoolStore(memoryStorage<StoredPools>().storage)
    const actions = store.getState()

    actions.renamePlayer('mid', 'Mira')
    actions.setChampion('mid', 'Ahri', 'comfort')
    actions.setChampion('mid', 'Azir', 'playable')
    actions.setChampion('mid', 'Ahri', 'playable')

    expect(store.getState().pools.mid).toMatchObject({
      name: 'Mira',
      champions: [
        { champion: 'Ahri', level: 'playable' },
        { champion: 'Azir', level: 'playable' },
      ],
    })
  })

  it('allows the same champion in different players’ pools and removes by role', () => {
    const store = createPoolStore(memoryStorage<StoredPools>().storage)
    const actions = store.getState()

    actions.setChampion('top', 'Ahri', 'comfort')
    actions.setChampion('mid', 'Ahri', 'playable')
    actions.removeChampion('top', 'Ahri')

    expect(store.getState().pools.top.champions).toEqual([])
    expect(store.getState().pools.mid.champions).toEqual([{ champion: 'Ahri', level: 'playable' }])
  })

  it('persists only pools and restores them independently of series storage', () => {
    const poolMemory = memoryStorage<StoredPools>()
    const seriesMemory = memoryStorage<{ series: Series }>()
    const pools = createPoolStore(poolMemory.storage)
    const series = createSeriesStore(seriesMemory.storage)

    pools.getState().renamePlayer('support', 'Sage')
    pools.getState().setChampion('support', 'Nami', 'comfort')
    series.getState().placeChampionAt(0, 6, 'Ahri')

    const persistedPoolState = poolMemory.values.get('fearless-draft-room-pools')?.state
    expect(persistedPoolState).toEqual({ pools: pools.getState().pools })
    expect(seriesMemory.values.has('fearless-draft-room-series')).toBe(true)

    const restored = createPoolStore(poolMemory.storage)
    expect(restored.getState().pools.support).toMatchObject({
      name: 'Sage',
      champions: [{ champion: 'Nami', level: 'comfort' }],
    })
    expect(createSeriesStore(seriesMemory.storage).getState().series.games[0]?.draft[6]).toBe('Ahri')
  })

  it('replaces the full pool set and persists the replacement', () => {
    const memory = memoryStorage<StoredPools>()
    const store = createPoolStore(memory.storage)
    const current = store.getState().pools
    const replacement = {
      ...current,
      top: {
        ...current.top,
        name: 'Abel',
        champions: [{ champion: 'Gnar', level: 'comfort' as const }],
      },
      mid: {
        ...current.mid,
        name: 'Lulit',
        champions: [{ champion: 'Ahri', level: 'comfort' as const }],
      },
    }

    store.getState().replacePools(replacement)

    expect(store.getState().pools).toEqual(replacement)
    expect(memory.values.get('fearless-draft-room-pools')?.state).toEqual({ pools: replacement })
    expect(createPoolStore(memory.storage).getState().pools).toEqual(replacement)
  })
})