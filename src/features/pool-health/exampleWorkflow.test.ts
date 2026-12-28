import { describe, expect, it, vi } from 'vitest'
import { createSeries, placeChampion } from '../../rules'
import { loadExampleIfConfirmed } from './exampleWorkflow'

describe('loadExampleIfConfirmed', () => {
  it('does not replace either store when overwrite confirmation is canceled', () => {
    const placed = placeChampion(createSeries(5), 4, 6, 'Ahri')
    if (!placed.ok) throw new Error('Expected the hidden-game pick to be legal')
    const originalPools = { marker: 'unchanged' }
    let seriesState = placed.series
    let poolState = originalPools
    const confirm = vi.fn(() => false)
    const replaceSeries = vi.fn((series) => { seriesState = series })
    const replacePools = vi.fn((pools) => { poolState = pools })

    const loaded = loadExampleIfConfirmed(
      seriesState,
      confirm,
      replaceSeries,
      replacePools,
    )

    expect(loaded).toBe(false)
    expect(confirm).toHaveBeenCalledOnce()
    expect(replaceSeries).not.toHaveBeenCalled()
    expect(replacePools).not.toHaveBeenCalled()
    expect(seriesState).toBe(placed.series)
    expect(poolState).toBe(originalPools)
  })

  it('confirms an existing entry and applies the example to both stores', () => {
    const placed = placeChampion(createSeries(5), 0, 6, 'Ahri')
    if (!placed.ok) throw new Error('Expected the draft pick to be legal')
    const confirm = vi.fn(() => true)
    const replaceSeries = vi.fn()
    const replacePools = vi.fn()

    expect(loadExampleIfConfirmed(placed.series, confirm, replaceSeries, replacePools)).toBe(true)
    expect(confirm).toHaveBeenCalledOnce()
    expect(replaceSeries).toHaveBeenCalledOnce()
    expect(replacePools).toHaveBeenCalledOnce()
    expect(replaceSeries.mock.calls[0]?.[0]).toMatchObject({ bestOf: 5, mode: 'hard' })
    expect(replacePools.mock.calls[0]?.[0].mid.name).toBe('Lulit')
  })

  it('does not prompt when the board is empty', () => {
    const confirm = vi.fn(() => false)
    const replaceSeries = vi.fn()
    const replacePools = vi.fn()

    expect(loadExampleIfConfirmed(createSeries(5), confirm, replaceSeries, replacePools)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(replaceSeries).toHaveBeenCalledOnce()
    expect(replacePools).toHaveBeenCalledOnce()
  })
})