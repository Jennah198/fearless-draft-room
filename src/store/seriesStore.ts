import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import { clearTurn, createSeries, placeChampion, type BestOf, type ChampionId, type FearlessMode, type Series, type Team } from '../rules'

export interface SeriesStore {
  series: Series
  replaceSeries: (series: Series) => void
  resetDrafts: () => void
  setBestOf: (bestOf: BestOf) => void
  setMode: (mode: FearlessMode) => void
  setGameSides: (gameIndex: number, blueSide: Team, firstPick: Team) => void
  placeChampionAt: (gameIndex: number, turnIndex: number, champion: ChampionId) => ReturnType<typeof placeChampion>
  clearTurnAt: (gameIndex: number, turnIndex: number) => void
}

type PersistedSeries = Pick<SeriesStore, 'series'>

export function createSeriesStore(storage?: PersistStorage<PersistedSeries>) {
  return create<SeriesStore>()(
    persist(
      (set, get) => ({
        series: createSeries(5),
        replaceSeries: (series) => set({ series }),
        resetDrafts: () =>
          set(({ series }) => ({
            series: series.games.reduce(
              (draftFree, game, gameIndex) => game.draft.reduce(
                (updated, champion, turnIndex) => champion === null
                  ? updated
                  : clearTurn(updated, gameIndex, turnIndex),
                draftFree,
              ),
              series,
            ),
          })),
        setBestOf: (bestOf) => set(({ series }) => ({ series: { ...series, bestOf } })),
        setMode: (mode) => set(({ series }) => ({ series: { ...series, mode } })),
        setGameSides: (gameIndex, blueSide, firstPick) =>
          set(({ series }) => ({
            series: {
              ...series,
              games: series.games.map((game, index) =>
                index === gameIndex ? { ...game, blueSide, firstPick } : game,
              ),
            },
          })),
        placeChampionAt: (gameIndex, turnIndex, champion) => {
          const result = placeChampion(get().series, gameIndex, turnIndex, champion)
          if (result.ok) set({ series: result.series })
          return result
        },
        clearTurnAt: (gameIndex, turnIndex) =>
          set(({ series }) => ({ series: clearTurn(series, gameIndex, turnIndex) })),
      }),
      {
        name: 'fearless-draft-room-series',
        partialize: ({ series }) => ({ series }),
        ...(storage ? { storage } : {}),
      },
    ),
  )
}

export const useSeriesStore = createSeriesStore()