import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import type { ChampionId, PlayerPool, PlayerRole, PoolLevel } from '../rules'

export interface PoolStore {
  pools: Record<PlayerRole, PlayerPool>
  replacePools: (pools: Record<PlayerRole, PlayerPool>) => void
  renamePlayer: (role: PlayerRole, name: string) => void
  setChampion: (role: PlayerRole, champion: ChampionId, level: PoolLevel) => void
  removeChampion: (role: PlayerRole, champion: ChampionId) => void
}

type PersistedPools = Pick<PoolStore, 'pools'>

function defaultPools(): Record<PlayerRole, PlayerPool> {
  const player = (role: PlayerRole): PlayerPool => ({
    role,
    name: role[0]!.toUpperCase() + role.slice(1),
    champions: [],
  })

  return {
    top: player('top'),
    jungle: player('jungle'),
    mid: player('mid'),
    bot: player('bot'),
    support: player('support'),
  }
}

export function createPoolStore(storage?: PersistStorage<PersistedPools>) {
  return create<PoolStore>()(
    persist(
      (set) => ({
        pools: defaultPools(),
        replacePools: (pools) => set({ pools }),
        renamePlayer: (role, name) =>
          set(({ pools }) => ({ pools: { ...pools, [role]: { ...pools[role], name } } })),
        setChampion: (role, champion, level) =>
          set(({ pools }) => {
            const player = pools[role]
            const existing = player.champions.some((entry) => entry.champion === champion)
            const champions = existing
              ? player.champions.map((entry) =>
                  entry.champion === champion ? { ...entry, level } : entry,
                )
              : [...player.champions, { champion, level }]
            return { pools: { ...pools, [role]: { ...player, champions } } }
          }),
        removeChampion: (role, champion) =>
          set(({ pools }) => ({
            pools: {
              ...pools,
              [role]: {
                ...pools[role],
                champions: pools[role].champions.filter((entry) => entry.champion !== champion),
              },
            },
          })),
      }),
      {
        name: 'fearless-draft-room-pools',
        partialize: ({ pools }) => ({ pools }),
        ...(storage ? { storage } : {}),
      },
    ),
  )
}

export const usePoolStore = createPoolStore()