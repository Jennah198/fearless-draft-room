import { describe, expect, it } from 'vitest'
import { locksFor } from './locks'
import { seriesOf } from './testSeries'
import type { FearlessMode, Team } from './types'

const gameOne = {
  usPicks: ['Ahri'],
  themPicks: ['Azir'],
  usBans: ['Yone'],
  themBans: ['Vi'],
}

const locked = (mode: FearlessMode, team: Team) =>
  [...locksFor(seriesOf(mode, gameOne), 1, team).keys()].sort()

describe('what each Fearless mode locks in the next game', () => {
  it('hard: both teams lose every pick, and bans come back', () => {
    expect(locked('hard', 'us')).toEqual(['Ahri', 'Azir'])
    expect(locked('hard', 'them')).toEqual(['Ahri', 'Azir'])
  })

  it('soft: a team loses only its own picks', () => {
    expect(locked('soft', 'us')).toEqual(['Ahri'])
    expect(locked('soft', 'them')).toEqual(['Azir'])
  })

  it('ironman: both teams lose every pick and every ban', () => {
    const all = ['Ahri', 'Azir', 'Vi', 'Yone']
    expect(locked('ironman', 'us')).toEqual(all)
    expect(locked('ironman', 'them')).toEqual(all)
  })

  it('off: nothing is locked', () => {
    expect(locked('off', 'us')).toEqual([])
  })
})

describe('locks across the series', () => {
  it('never apply to the first game', () => {
    expect(locksFor(seriesOf('hard', gameOne), 0, 'us').size).toBe(0)
  })

  it('come only from earlier games', () => {
    const series = seriesOf('hard', {}, { usPicks: ['Jinx'] }, { usPicks: ['Orianna'] })
    expect([...locksFor(series, 2, 'us').keys()]).toEqual(['Jinx'])
  })

  it('add up to 40 champions by game five of hard Fearless', () => {
    const games = [0, 1, 2, 3].map((g) => ({
      usPicks: [0, 1, 2, 3, 4].map((i) => `Us${g}${i}`),
      themPicks: [0, 1, 2, 3, 4].map((i) => `Them${g}${i}`),
    }))
    expect(locksFor(seriesOf('hard', ...games), 4, 'us').size).toBe(40)
  })

  it('say who used the champion, how and when', () => {
    const lock = locksFor(seriesOf('hard', {}, gameOne), 4, 'us').get('Azir')
    expect(lock).toEqual({ champion: 'Azir', gameIndex: 1, team: 'them', kind: 'pick' })
  })

  it('keep the first cause when a champion comes up twice', () => {
    const series = seriesOf('ironman', { themBans: ['Vi'] }, { usPicks: ['Vi'] })
    expect(locksFor(series, 2, 'us').get('Vi')).toMatchObject({ gameIndex: 0, kind: 'ban' })
  })

  it('reject a game that does not exist', () => {
    expect(() => locksFor(seriesOf('hard'), 5, 'us')).toThrow(RangeError)
  })
})
