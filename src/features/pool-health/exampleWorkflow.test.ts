import { describe, expect, it, vi } from 'vitest'
import { createSeries, placeChampion } from '../../rules'
import type { DraftPlan } from '../../rules'
import { loadExampleIfConfirmed } from './exampleWorkflow'

const existingPlan: DraftPlan = {
  id: 'existing',
  trigger: { kind: 'ban', champion: 'Orianna' },
  role: 'mid',
  answers: ['Syndra'],
}

describe('loadExampleIfConfirmed', () => {
  it('does not replace any store when overwrite confirmation is canceled', () => {
    const placed = placeChampion(createSeries(5), 4, 6, 'Ahri')
    if (!placed.ok) throw new Error('Expected the hidden-game pick to be legal')
    const originalPools = { marker: 'unchanged' }
    const originalPlans = [existingPlan]
    let seriesState = placed.series
    let poolState = originalPools
    let planState = originalPlans
    const confirm = vi.fn(() => false)
    const replaceSeries = vi.fn((series) => { seriesState = series })
    const replacePools = vi.fn((pools) => { poolState = pools })
    const replacePlans = vi.fn((plans) => { planState = plans })

    const loaded = loadExampleIfConfirmed(
      seriesState,
      planState,
      confirm,
      replaceSeries,
      replacePools,
      replacePlans,
    )

    expect(loaded).toBe(false)
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('plans'))
    expect(replaceSeries).not.toHaveBeenCalled()
    expect(replacePools).not.toHaveBeenCalled()
    expect(replacePlans).not.toHaveBeenCalled()
    expect(seriesState).toBe(placed.series)
    expect(poolState).toBe(originalPools)
    expect(planState).toBe(originalPlans)
  })

  it('confirms an existing entry and applies the example to every store', () => {
    const placed = placeChampion(createSeries(5), 0, 6, 'Ahri')
    if (!placed.ok) throw new Error('Expected the draft pick to be legal')
    const confirm = vi.fn(() => true)
    const replaceSeries = vi.fn()
    const replacePools = vi.fn()
    const replacePlans = vi.fn()

    expect(loadExampleIfConfirmed(placed.series, [], confirm, replaceSeries, replacePools, replacePlans)).toBe(true)
    expect(confirm).toHaveBeenCalledOnce()
    expect(replaceSeries).toHaveBeenCalledOnce()
    expect(replacePools).toHaveBeenCalledOnce()
    expect(replacePlans).toHaveBeenCalledOnce()
    expect(replaceSeries.mock.calls[0]?.[0]).toMatchObject({ bestOf: 5, mode: 'hard' })
    expect(replacePools.mock.calls[0]?.[0].mid.name).toBe('Lulit')
    expect(replacePlans.mock.calls[0]?.[0]).toHaveLength(5)
  })

  it('asks before replacing saved plans even when the board is empty', () => {
    const confirm = vi.fn(() => false)
    const replaceSeries = vi.fn()
    const replacePools = vi.fn()
    const replacePlans = vi.fn()

    expect(loadExampleIfConfirmed(createSeries(5), [existingPlan], confirm, replaceSeries, replacePools, replacePlans)).toBe(false)
    expect(confirm).toHaveBeenCalledOnce()
    expect(replaceSeries).not.toHaveBeenCalled()
    expect(replacePools).not.toHaveBeenCalled()
    expect(replacePlans).not.toHaveBeenCalled()
  })

  it('does not prompt when the board and plan list are empty', () => {
    const confirm = vi.fn(() => false)
    const replaceSeries = vi.fn()
    const replacePools = vi.fn()
    const replacePlans = vi.fn()

    expect(loadExampleIfConfirmed(createSeries(5), [], confirm, replaceSeries, replacePools, replacePlans)).toBe(true)
    expect(confirm).not.toHaveBeenCalled()
    expect(replaceSeries).toHaveBeenCalledOnce()
    expect(replacePools).toHaveBeenCalledOnce()
    expect(replacePlans).toHaveBeenCalledOnce()
  })
})