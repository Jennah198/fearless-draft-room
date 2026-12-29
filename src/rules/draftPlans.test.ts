import { describe, expect, it } from 'vitest'
import { checkPlan, clearTurn, createSeries, placeChampion, type DraftPlan } from './index'
import { teamOnTurn } from './draftOrder'
import { gameAt } from './series'
import { seriesOf, turnsOf } from './testSeries'

const makePlan = (overrides: Partial<DraftPlan> = {}): DraftPlan => ({
  id: 'mid-if-they-ban-orianna',
  trigger: { kind: 'ban', champion: 'Orianna' },
  role: 'mid',
  answers: ['Syndra', 'Viktor'],
  ...overrides,
})

describe('checking draft plans', () => {
  it('keeps a plan ready while the opponent can still ban its trigger', () => {
    expect(checkPlan(createSeries(3), 0, makePlan())).toMatchObject({
      state: 'ready',
      bestAnswer: 'Syndra',
      answerReasons: [],
    })
  })

  it('marks a plan not needed after the opponent fills every ban without the trigger', () => {
    const series = seriesOf('hard', { themBans: ['Vi', 'Azir', 'Jinx', 'Aatrox', 'Gnar'] })
    expect(checkPlan(series, 0, makePlan()).state).toBe('not-needed')
  })

  it('asks for the best available answer when the opponent bans the trigger', () => {
    const series = seriesOf('hard', { themBans: ['Orianna'] })
    expect(checkPlan(series, 0, makePlan())).toMatchObject({
      state: 'now',
      bestAnswer: 'Syndra',
      answerReasons: [],
    })
  })

  it('marks a plan done when we already picked one of its answers', () => {
    const series = seriesOf('hard', { usPicks: ['Viktor'], themBans: ['Orianna'] })
    expect(checkPlan(series, 0, makePlan()).state).toBe('done')
  })

  it('is impossible when every answer is hard-locked by the previous game', () => {
    const series = seriesOf('hard', { themPicks: ['Syndra', 'Viktor'] }, { themBans: ['Orianna'] })
    expect(checkPlan(series, 1, makePlan())).toMatchObject({
      state: 'impossible',
      bestAnswer: null,
      answerReasons: [
        { champion: 'Syndra', reason: { type: 'locked' } },
        { champion: 'Viktor', reason: { type: 'locked' } },
      ],
    })
  })

  it('moves to the second answer when the preferred answer is locked', () => {
    const series = seriesOf('hard', { themPicks: ['Syndra'] })
    expect(checkPlan(series, 1, makePlan())).toMatchObject({
      state: 'ready',
      bestAnswer: 'Viktor',
      answerReasons: [{ champion: 'Syndra', reason: { type: 'locked' } }],
    })
  })

  it('keeps the opponent’s earlier pick available under soft Fearless', () => {
    const series = seriesOf('soft', { themPicks: ['Syndra'] })
    expect(checkPlan(series, 1, makePlan())).toMatchObject({
      state: 'ready',
      bestAnswer: 'Syndra',
      answerReasons: [],
    })
  })

  it('recognizes their pick as the trigger when they pick first', () => {
    const created = createSeries(3)
    const game = { ...gameAt(created, 0), firstPick: 'them' as const }
    const series = { ...created, games: created.games.with(0, game) }
    const triggerTurn = turnsOf(game, 'them', 'pick')[0]!
    const placement = placeChampion(series, 0, triggerTurn, 'Orianna')
    if (!placement.ok) throw new Error('Expected the opponent trigger pick to be legal')

    expect(checkPlan(placement.series, 0, makePlan({ trigger: { kind: 'pick', champion: 'Orianna' } }))).toMatchObject({
      state: 'now',
      bestAnswer: 'Syndra',
    })
    expect(teamOnTurn(game, triggerTurn)).toBe('them')
  })

  it('brings a later plan back when an earlier game pick is corrected', () => {
    const series = seriesOf('hard', { themPicks: ['Syndra'] }, { themBans: ['Orianna'] })
    expect(checkPlan(series, 1, makePlan({ answers: ['Syndra'] })).state).toBe('impossible')

    const earlierPick = turnsOf(gameAt(series, 0), 'them', 'pick')[0]!
    const corrected = clearTurn(series, 0, earlierPick)
    expect(checkPlan(corrected, 1, makePlan({ answers: ['Syndra'] }))).toMatchObject({
      state: 'now',
      bestAnswer: 'Syndra',
      answerReasons: [],
    })
  })

  it('reports no picks left for every answer after our five picks are filled', () => {
    const series = seriesOf('hard', {
      usPicks: ['Aatrox', 'Gnar', 'Ornn', 'Renekton', 'Kaisa'],
      themBans: ['Orianna'],
    })
    expect(checkPlan(series, 0, makePlan())).toMatchObject({
      state: 'impossible',
      bestAnswer: null,
      answerReasons: [
        { champion: 'Syndra', reason: { type: 'no-picks-left' } },
        { champion: 'Viktor', reason: { type: 'no-picks-left' } },
      ],
    })
  })

  it('reports an answer already in the game as an occupied-turn problem', () => {
    const series = seriesOf('hard', { themBans: ['Orianna', 'Syndra'] })
    expect(checkPlan(series, 0, makePlan({ answers: ['Syndra', 'Viktor'] }))).toMatchObject({
      state: 'now',
      bestAnswer: 'Viktor',
      answerReasons: [{ champion: 'Syndra', reason: { type: 'already-in-draft' } }],
    })
  })

  it('rejects a game index outside the series', () => {
    expect(() => checkPlan(createSeries(3), 3, makePlan())).toThrow(RangeError)
  })
})