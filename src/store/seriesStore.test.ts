import { describe, expect, it } from 'vitest'
import type { PersistStorage } from 'zustand/middleware'
import { createSeriesStore } from './seriesStore'
import { createSeries, findConflicts, placeChampion, type Series } from '../rules'

function memoryStorage() {
  const values = new Map<string, { state: { series: Series }; version?: number }>()
  const storage: PersistStorage<{ series: Series }> = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
    removeItem: (name) => values.delete(name),
  }
  return storage
}

describe('series store', () => {
  it('places and clears champions through the rules', () => {
    const store = createSeriesStore(memoryStorage())
    expect(store.getState().placeChampionAt(0, 6, 'Ahri').ok).toBe(true)
    expect(store.getState().series.games[0]?.draft[6]).toBe('Ahri')
    store.getState().clearTurnAt(0, 6)
    expect(store.getState().series.games[0]?.draft[6]).toBeNull()
  })

  it('refuses locked champions without changing the series', () => {
    const store = createSeriesStore(memoryStorage())
    store.getState().placeChampionAt(0, 6, 'Ahri')
    const before = store.getState().series
    const result = store.getState().placeChampionAt(1, 6, 'Ahri')
    expect(result).toMatchObject({
      ok: false,
      problem: { type: 'locked', lock: { champion: 'Ahri', gameIndex: 0, team: 'us', kind: 'pick' } },
    })
    expect(store.getState().series).toBe(before)
  })

  it('retains a previously valid pick and reports its conflict after a team setting changes', () => {
    const store = createSeriesStore(memoryStorage())
    store.getState().setMode('soft')
    store.getState().placeChampionAt(0, 6, 'Ahri')
    store.getState().setGameSides(1, 'us', 'them')
    expect(store.getState().placeChampionAt(1, 6, 'Ahri').ok).toBe(true)

    store.getState().setGameSides(1, 'us', 'us')
    expect(store.getState().series.games[1]?.draft[6]).toBe('Ahri')
    expect(findConflicts(store.getState().series)).toHaveLength(1)
  })

  it('keeps games four and five when switching best-of length', () => {
    const store = createSeriesStore(memoryStorage())
    store.getState().placeChampionAt(4, 6, 'Ahri')
    store.getState().setBestOf(3)
    expect(store.getState().series.games).toHaveLength(5)
    store.getState().setBestOf(5)
    expect(store.getState().series.games[4]?.draft[6]).toBe('Ahri')
  })

  it('updates the mode and independent per-game sides without losing drafts', () => {
    const store = createSeriesStore(memoryStorage())
    store.getState().placeChampionAt(0, 6, 'Ahri')
    store.getState().setGameSides(0, 'them', 'us')
    store.getState().setMode('ironman')
    expect(store.getState().series.games[0]).toMatchObject({ blueSide: 'them', firstPick: 'us' })
    expect(store.getState().series.games[0]?.draft[6]).toBe('Ahri')
    expect(store.getState().series.mode).toBe('ironman')
  })

  it('persists the series and restores it into a new store', () => {
    const storage = memoryStorage()
    const first = createSeriesStore(storage)
    first.getState().placeChampionAt(0, 6, 'Ahri')
    first.getState().setBestOf(3)

    const restored = createSeriesStore(storage)
    expect(restored.getState().series.bestOf).toBe(3)
    expect(restored.getState().series.games[0]?.draft[6]).toBe('Ahri')
  })

  it('replaces and persists a series', () => {
    const storage = memoryStorage()
    const store = createSeriesStore(storage)
    const replacement = createSeries(3, 'ironman')
    const placed = placeChampion(replacement, 0, 6, 'Ahri')
    if (!placed.ok) throw new Error('Expected the replacement series pick to be legal')

    store.getState().replaceSeries(placed.series)

    const restored = createSeriesStore(storage)
    expect(restored.getState().series).toMatchObject({ bestOf: 3, mode: 'ironman' })
    expect(restored.getState().series.games).toHaveLength(3)
    expect(restored.getState().series.games[0]?.draft[6]).toBe('Ahri')
  })

  it('resets visible and hidden drafts while preserving series settings and game slots', () => {
    const store = createSeriesStore(memoryStorage())
    store.getState().placeChampionAt(0, 6, 'Ahri')
    store.getState().placeChampionAt(4, 6, 'Azir')
    store.getState().setGameSides(4, 'them', 'them')
    store.getState().setMode('ironman')
    store.getState().setBestOf(3)
    const beforeReset = store.getState().series

    store.getState().resetDrafts()

    const reset = store.getState().series
    expect(beforeReset.games[0]?.draft[6]).toBe('Ahri')
    expect(beforeReset.games[4]?.draft[6]).toBe('Azir')
    expect(reset.games).toHaveLength(5)
    expect(reset.games.every((game) => game.draft.every((champion) => champion === null))).toBe(true)
    expect(reset).toMatchObject({ bestOf: 3, mode: 'ironman' })
    expect(reset.games[4]).toMatchObject({ blueSide: 'them', firstPick: 'them' })
  })
})