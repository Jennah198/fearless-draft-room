import { describe, expect, it } from 'vitest'
import { createExample } from '../../data/example'
import { draftFacts } from './draftFacts'

describe('draftFacts', () => {
  it('builds current-game draft and free pool facts without player names', () => {
    const { series, pools } = createExample()
    const facts = draftFacts(series, 0, pools)

    expect(facts).toMatchObject({
      gameNumber: 1,
      bestOf: 5,
      mode: 'hard',
      ourSide: 'blue',
      firstPick: 'us',
    })
    expect(facts.draft.us.bans).toContain('Yone')
    expect(facts.draft.them.bans).toContain('Ambessa')
    expect(facts.draft.us.picks).toContain('Ahri')
    expect(facts.draft.them.picks).toContain('Taliyah')
    expect(facts.roles.mid.comfort).not.toContain('Ahri')
    expect(facts.roles.mid.comfort).toContain('Azir')
    expect(JSON.stringify(facts)).not.toContain('Lulit')
    expect(JSON.stringify(facts)).not.toContain('Abel')
  })

  it('keeps side independent from first pick and carries the Fearless mode', () => {
    const { series, pools } = createExample()
    const game = series.games[0]!
    const changed = {
      ...series,
      mode: 'ironman' as const,
      games: [{ ...game, blueSide: 'us' as const, firstPick: 'them' as const }, ...series.games.slice(1)],
    }

    expect(draftFacts(changed, 0, pools)).toMatchObject({
      mode: 'ironman',
      ourSide: 'blue',
      firstPick: 'them',
    })
  })

  it('rejects a game index outside the series', () => {
    const { series, pools } = createExample()

    expect(() => draftFacts(series, 5, pools)).toThrow(RangeError)
  })
})