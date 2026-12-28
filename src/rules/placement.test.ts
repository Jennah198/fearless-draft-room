import { describe, expect, it } from 'vitest'
import { clearTurn, findProblem, placeChampion } from './placement'
import { gameAt } from './series'
import { seriesOf, turnsOf } from './testSeries'
import type { Series, Team } from './types'

const turn = (series: Series, team: Team, kind: 'pick' | 'ban') =>
  turnsOf(gameAt(series, 1), team, kind)[0]!

describe('placing a champion', () => {
  it('fills the turn and leaves the original series alone', () => {
    const before = seriesOf('hard')
    const result = placeChampion(before, 0, 6, 'Ahri')
    expect(result.ok && gameAt(result.series, 0).draft[6]).toBe('Ahri')
    expect(gameAt(before, 0).draft[6]).toBeNull()
  })

  it('refuses a champion the opponent used earlier in hard Fearless', () => {
    const series = seriesOf('hard', { themPicks: ['Azir'] })
    const result = placeChampion(series, 1, turn(series, 'us', 'pick'), 'Azir')
    expect(result).toEqual({
      ok: false,
      problem: {
        type: 'locked',
        lock: { champion: 'Azir', gameIndex: 0, team: 'them', kind: 'pick' },
      },
    })
  })

  it('allows that same champion in soft Fearless', () => {
    const series = seriesOf('soft', { themPicks: ['Azir'] })
    expect(findProblem(series, 1, turn(series, 'us', 'pick'), 'Azir')).toBeNull()
    expect(findProblem(series, 1, turn(series, 'them', 'pick'), 'Azir')).not.toBeNull()
  })

  it('refuses a champion already banned or picked in the same game', () => {
    const series = seriesOf('off', { themBans: ['Vi'] })
    const bannedAt = turnsOf(gameAt(series, 0), 'them', 'ban')[0]!
    expect(findProblem(series, 0, 6, 'Vi')).toEqual({
      type: 'already-in-draft',
      turnIndex: bannedAt,
    })
  })

  it('lets a turn be replaced, or set again to the same champion', () => {
    const series = seriesOf('hard', { usPicks: ['Ahri'] })
    const at = turnsOf(gameAt(series, 0), 'us', 'pick')[0]!
    expect(findProblem(series, 0, at, 'Ahri')).toBeNull()
    expect(findProblem(series, 0, at, 'Jinx')).toBeNull()
  })
})

describe('banning a locked champion', () => {
  it('is refused in hard Fearless, where the ban would be wasted', () => {
    const series = seriesOf('hard', { usPicks: ['Ahri'] })
    expect(findProblem(series, 1, turn(series, 'us', 'ban'), 'Ahri')?.type).toBe('locked')
  })

  it('is allowed in soft Fearless, to deny it to the opponent', () => {
    const series = seriesOf('soft', { usPicks: ['Ahri'] })
    expect(findProblem(series, 1, turn(series, 'us', 'ban'), 'Ahri')).toBeNull()
  })

  it('is refused in soft Fearless once both teams have used it', () => {
    const series = seriesOf('soft', { usPicks: ['Ahri'] }, { themPicks: ['Ahri'] })
    const at = turnsOf(gameAt(series, 2), 'us', 'ban')[0]!
    expect(findProblem(series, 2, at, 'Ahri')?.type).toBe('locked')
  })
})

describe('clearing a turn', () => {
  it('unlocks the champion in later games', () => {
    const series = seriesOf('hard', { usPicks: ['Ahri'] })
    const at = turnsOf(gameAt(series, 0), 'us', 'pick')[0]!
    const cleared = clearTurn(series, 0, at)
    expect(findProblem(series, 1, turn(series, 'us', 'pick'), 'Ahri')).not.toBeNull()
    expect(findProblem(cleared, 1, turn(cleared, 'us', 'pick'), 'Ahri')).toBeNull()
  })

  it('rejects a turn that does not exist', () => {
    expect(() => clearTurn(seriesOf('hard'), 0, 20)).toThrow(RangeError)
  })
})
