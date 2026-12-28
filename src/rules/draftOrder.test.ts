import { describe, expect, it } from 'vitest'
import { DRAFT_ORDER, teamOnTurn, turnAt } from './draftOrder'
import { createGame, createSeries, gameAt } from './series'

describe('the draft order', () => {
  it('gives each team five bans and five picks', () => {
    for (const first of [true, false]) {
      for (const kind of ['ban', 'pick']) {
        const count = DRAFT_ORDER.filter((t) => t.first === first && t.kind === kind).length
        expect(count).toBe(5)
      }
    }
  })

  it('runs three bans each, three picks each, two bans each, two picks each', () => {
    const phases = DRAFT_ORDER.map((t) => t.kind[0]).join('')
    expect(phases).toBe('bbbbbbppppppbbbbpppp')
  })

  it('hands the second ban phase to the team without first pick', () => {
    expect(turnAt(11).first).toBe(false)
    expect(turnAt(12)).toEqual({ kind: 'ban', first: false })
    expect(turnAt(19)).toEqual({ kind: 'pick', first: false })
  })

  it('follows first pick, not blue side', () => {
    const game = { ...createGame(), blueSide: 'us', firstPick: 'them' } as const
    expect(teamOnTurn(game, 0)).toBe('them')
    expect(teamOnTurn(game, 1)).toBe('us')
  })

  it('rejects a turn that does not exist', () => {
    expect(() => turnAt(20)).toThrow(RangeError)
  })
})

describe('a new series', () => {
  it.each([3, 5] as const)('has every game of a best of %i, all empty', (bestOf) => {
    const series = createSeries(bestOf)
    expect(series.games).toHaveLength(bestOf)
    expect(series.games.every((g) => g.draft.length === 20)).toBe(true)
    expect(series.games.flatMap((g) => g.draft).every((c) => c === null)).toBe(true)
  })

  it('uses hard Fearless unless told otherwise', () => {
    expect(createSeries(3).mode).toBe('hard')
    expect(createSeries(3, 'soft').mode).toBe('soft')
  })

  it('rejects a game that does not exist', () => {
    expect(() => gameAt(createSeries(3), 3)).toThrow(RangeError)
  })
})
