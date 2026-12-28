import { describe, expect, it } from 'vitest'
import { findConflicts } from './conflicts'
import { placeChampion } from './placement'
import { gameAt } from './series'
import { seriesOf, turnsOf } from './testSeries'

describe('finding conflicts', () => {
  it('reports nothing for a legal series', () => {
    expect(findConflicts(seriesOf('hard', { usPicks: ['Ahri'] }, { usPicks: ['Jinx'] }))).toEqual([])
  })

  it('flags a later pick when an earlier game is corrected', () => {
    const series = seriesOf('hard', {}, { usPicks: ['Ahri'] })
    const corrected = placeChampion(series, 0, 6, 'Ahri')
    if (!corrected.ok) throw new Error('game one should accept the correction')

    expect(findConflicts(corrected.series)).toMatchObject([
      { gameIndex: 1, champion: 'Ahri', problem: { type: 'locked', lock: { gameIndex: 0 } } },
    ])
  })

  it('flags picks that a stricter mode makes illegal', () => {
    const soft = seriesOf('soft', { themPicks: ['Azir'] }, { usPicks: ['Azir'] })
    expect(findConflicts(soft)).toEqual([])
    expect(findConflicts({ ...soft, mode: 'hard' })).toHaveLength(1)
  })

  it('flags both turns when a champion appears twice in one game', () => {
    const series = seriesOf('off', { usPicks: ['Vi'], themBans: ['Vi'] })
    const game = gameAt(series, 0)
    const turns = [turnsOf(game, 'them', 'ban')[0], turnsOf(game, 'us', 'pick')[0]]
    expect(findConflicts(series).map((c) => c.turnIndex)).toEqual(turns)
  })
})
