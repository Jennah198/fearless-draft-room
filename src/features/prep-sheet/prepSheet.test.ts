import { describe, expect, it } from 'vitest'
import { CHAMPIONS } from '../../data/champions'
import { createExample } from '../../data/example'
import { createSeries, DRAFT_ORDER, placeChampion, teamOnTurn, type PlayerPool, type PlayerRole } from '../../rules'
import { buildPrepSheetModel } from './prepSheet'

const emptyPools = (): Record<PlayerRole, PlayerPool> => {
  const player = (role: PlayerRole): PlayerPool => ({ role, name: role, champions: [] })
  return {
    top: player('top'),
    jungle: player('jungle'),
    mid: player('mid'),
    bot: player('bot'),
    support: player('support'),
  }
}

describe('prep sheet model', () => {
  it('builds game one details without mixing side and pick order', () => {
    const example = createExample()
    const series = {
      ...example.series,
      games: example.series.games.map((game, index) => index === 0
        ? { ...game, blueSide: 'them' as const, firstPick: 'us' as const }
        : game),
    }

    const sheet = buildPrepSheetModel(series, 0, example.pools, example.plans)

    expect(sheet).toMatchObject({ gameNumber: 1, bestOf: 5, side: 'Red', firstPick: 'us', warning: null })
    expect(sheet.players.find(({ role }) => role === 'jungle')?.gone).toContainEqual({
      name: 'Vi',
      reason: 'Already picked by Us in this game',
    })
    expect(sheet.locks).toMatchObject({ sameForBoth: true, us: [], them: [] })
  })

  it('uses the game three warning priority and keeps useful plans in panel order', () => {
    const { series, pools, plans } = createExample()
    const sheet = buildPrepSheetModel(series, 2, pools, plans)

    expect(sheet.warning).toBe('Lulit is down to one comfort champion: Orianna.')
    expect(sheet.plans.useful.map(({ trigger }) => trigger)).toEqual([
      'If they ban Orianna',
      'If they pick Ornn',
      "If they ban Kai'Sa",
    ])
    expect(sheet.plans.impossible).toHaveLength(1)
    expect(sheet.plans.impossible[0]?.unavailableAnswers).toEqual([
      { name: 'Rell', reason: 'Picked by Us in game 1' },
      { name: 'Leona', reason: 'Picked by Us in game 2' },
    ])
  })

  it('shows both complete lock causes for game five of the example', () => {
    const { series, pools, plans } = createExample()
    const sheet = buildPrepSheetModel(series, 4, pools, plans)

    expect(sheet).toMatchObject({ gameNumber: 5, bestOf: 5, locks: { sameForBoth: true } })
    expect(sheet.locks.us.reduce((total, group) => total + group.champions.length, 0)).toBe(20)
    expect(sheet.locks.them).toEqual(sheet.locks.us)
    expect(sheet.locks.us).toContainEqual({
      gameIndex: 0,
      team: 'us',
      kind: 'pick',
      champions: expect.arrayContaining(['Vi', 'Ahri', 'Renekton', 'Jinx', 'Rell']),
    })
  })

  it('groups all 80 game-five Ironman locks into compact per-game, team, and kind lines', () => {
    let series = createSeries(5, 'ironman')
    const champions = CHAMPIONS.slice(0, DRAFT_ORDER.length * 4)
    for (let gameIndex = 0; gameIndex < 4; gameIndex += 1) {
      for (let turnIndex = 0; turnIndex < DRAFT_ORDER.length; turnIndex += 1) {
        const champion = champions[gameIndex * DRAFT_ORDER.length + turnIndex]!
        const placement = placeChampion(series, gameIndex, turnIndex, champion.id)
        if (!placement.ok) throw new Error(`Unexpected invalid test draft: ${champion.id}`)
        series = placement.series
      }
    }

    const sheet = buildPrepSheetModel(series, 4, emptyPools(), [])

    expect(sheet.locks.us).toHaveLength(16)
    expect(sheet.locks.us.reduce((total, group) => total + group.champions.length, 0)).toBe(80)
    expect(sheet.locks.them).toEqual(sheet.locks.us)
    expect(new Set(sheet.locks.us.map(({ gameIndex, team, kind }) => `${gameIndex}-${team}-${kind}`)).size).toBe(16)
  })

  it('omits gone answers from ready and now plans while preserving impossible-plan reasons', () => {
    const { series, pools, plans } = createExample()
    const ready = buildPrepSheetModel(series, 2, pools, plans)
    const readyPlan = ready.plans.useful.find(({ id }) => id === 'example-top-ornn')

    expect(readyPlan).toMatchObject({ state: 'ready', answers: ['Aatrox'], unavailableAnswers: [] })

    const game = series.games[2]!
    const opponentPick = DRAFT_ORDER.findIndex((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'them',
    )
    const placement = placeChampion(series, 2, opponentPick, 'Ornn')
    if (!placement.ok) throw new Error('Unexpected invalid test trigger: Ornn')
    const now = buildPrepSheetModel(placement.series, 2, pools, [plans[1]!])

    expect(now.plans.useful[0]).toMatchObject({ state: 'now', answers: ['Aatrox'], unavailableAnswers: [] })
    expect(ready.plans.impossible[0]?.unavailableAnswers).toEqual([
      { name: 'Rell', reason: 'Picked by Us in game 1' },
      { name: 'Leona', reason: 'Picked by Us in game 2' },
    ])
  })

  it('keeps the no-picks-left reason for an impossible plan', () => {
    let series = createSeries(3)
    const ownPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(series.games[0]!, turnIndex) === 'us' ? [turnIndex] : [],
    )
    for (const [index, turnIndex] of ownPickTurns.entries()) {
      const champion = CHAMPIONS[index]!.id
      const placement = placeChampion(series, 0, turnIndex, champion)
      if (!placement.ok) throw new Error(`Unexpected invalid test pick: ${champion}`)
      series = placement.series
    }
    const answers = [CHAMPIONS[10]!, CHAMPIONS[11]!]
    const plan = {
      id: 'no-picks-left',
      trigger: { kind: 'ban' as const, champion: CHAMPIONS[12]!.id },
      role: 'mid' as const,
      answers: answers.map(({ id }) => id),
    }

    const sheet = buildPrepSheetModel(series, 0, emptyPools(), [plan])

    expect(sheet.plans.impossible[0]?.unavailableAnswers).toEqual(answers.map(({ name }) => ({
      name,
      reason: 'No picks left this game',
    })))
  })

  it('handles an empty series and unset pools', () => {
    const series = createSeries(3)
    const sheet = buildPrepSheetModel(series, 0, emptyPools(), [])

    expect(sheet.warning).toBeNull()
    expect(sheet.players).toHaveLength(5)
    expect(sheet.players.every(({ poolSet, comfort, playable, gone }) =>
      !poolSet && comfort.length === 0 && playable.length === 0 && gone.length === 0,
    )).toBe(true)
    expect(sheet.locks).toMatchObject({ sameForBoth: true, us: [], them: [] })
  })

  it('uses team-specific locks in soft mode and no carry-over when Fearless is off', () => {
    const { series, pools, plans } = createExample()
    const soft = buildPrepSheetModel({ ...series, mode: 'soft' }, 2, pools, plans)
    const off = buildPrepSheetModel({ ...series, mode: 'off' }, 2, pools, plans)

    expect(soft.locks.sameForBoth).toBe(false)
    expect(soft.locks.us.every(({ team }) => team === 'us')).toBe(true)
    expect(soft.locks.them.every(({ team }) => team === 'them')).toBe(true)
    expect(off.locks).toMatchObject({ sameForBoth: true, us: [], them: [] })
  })

  it('marks current bans, opponent picks and own picks as no longer free', () => {
    let series = createSeries(3, 'off')
    for (const [turnIndex, champion] of [[0, 'Yone'], [1, 'Ahri'], [6, 'Viktor'], [7, 'Syndra']] as const) {
      const placement = placeChampion(series, 0, turnIndex, champion)
      if (!placement.ok) throw new Error(`Unexpected invalid test draft: ${champion}`)
      series = placement.series
    }
    const pools = emptyPools()
    pools.mid = {
      role: 'mid',
      name: 'Lulit',
      champions: [
        { champion: 'Ahri', level: 'comfort' },
        { champion: 'Viktor', level: 'playable' },
        { champion: 'Syndra', level: 'comfort' },
        { champion: 'Orianna', level: 'comfort' },
      ],
    }

    const sheet = buildPrepSheetModel(series, 0, pools, [])
    const mid = sheet.players.find(({ role }) => role === 'mid')!

    expect(mid.comfort).toEqual(['Orianna'])
    expect(mid.playable).toEqual([])
    expect(mid.gone).toEqual([
      { name: 'Ahri', reason: 'Already banned by Them in this game' },
      { name: 'Viktor', reason: 'Already picked by Us in this game' },
      { name: 'Syndra', reason: 'Already picked by Them in this game' },
    ])
  })
})