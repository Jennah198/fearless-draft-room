import { describe, expect, it } from 'vitest'
import { DRAFT_ORDER, teamOnTurn } from './draftOrder'
import { createGame, createSeries } from './series'
import { poolHealth, type PlayerPool } from './poolHealth'
import { seriesOf, turnsOf } from './testSeries'
import type { FearlessMode, Game } from './types'

const player: PlayerPool = {
  role: 'mid',
  name: 'Mid',
  champions: [
    { champion: 'Ahri', level: 'comfort' },
    { champion: 'Azir', level: 'comfort' },
    { champion: 'Annie', level: 'playable' },
  ],
}

const draftGame = (
  firstPick: 'us' | 'them',
  blueSide: 'us' | 'them',
  filled: Record<number, string>,
): Game => {
  const game = createGame()
  const draft = [...game.draft]
  Object.entries(filled).forEach(([turn, champion]) => {
    draft[Number(turn)] = champion
  })
  return { ...game, firstPick, blueSide, draft }
}

const seriesWithGame = (mode: FearlessMode, game: Game) => {
  const series = createSeries(3, mode)
  return { ...series, games: [game, ...series.games.slice(1)] }
}

describe('poolHealth', () => {
  it.each<FearlessMode>(['hard', 'soft', 'ironman', 'off'])(
    'uses %s carryover rules for previous games',
    (mode) => {
      const series = seriesOf(
        mode,
        { usPicks: ['Ahri'], themPicks: ['Azir'], usBans: ['Annie'], themBans: ['Lux'] },
      )
      const result = poolHealth(series, 1, player)
      const unavailable = new Map(result.unavailable.map((entry) => [entry.champion, entry.reason.kind]))

      expect(unavailable.has('Ahri')).toBe(mode === 'hard' || mode === 'soft' || mode === 'ironman')
      expect(unavailable.has('Azir')).toBe(mode === 'hard' || mode === 'ironman')
      expect(unavailable.has('Annie')).toBe(mode === 'ironman')
      expect(result.available.map((entry) => entry.champion)).toEqual(
        player.champions
          .filter((entry) => !unavailable.has(entry.champion))
          .map((entry) => entry.champion),
      )
    },
  )

  it('removes either team’s current-game bans and the opponent’s picks, not our pick', () => {
    const game = createGame()
    const usBan = turnsOf(game, 'us', 'ban')[0]!
    const theirBan = turnsOf(game, 'them', 'ban')[0]!
    const usPick = turnsOf(game, 'us', 'pick')[0]!
    const theirPick = turnsOf(game, 'them', 'pick')[0]!
    const series = seriesWithGame('hard', draftGame('us', 'them', {
      [usBan]: 'Ahri',
      [theirBan]: 'Azir',
      [usPick]: 'Annie',
      [theirPick]: 'Lux',
    }))

    const result = poolHealth(series, 0, {
      ...player,
      champions: [...player.champions, { champion: 'Lux', level: 'playable' }],
    })

    expect(result.unavailable.map(({ champion, reason }) => [champion, reason.kind])).toEqual([
      ['Ahri', 'ban'],
      ['Azir', 'ban'],
      ['Lux', 'opponent-pick'],
    ])
    expect(result.available.map(({ champion }) => champion)).toContain('Annie')
  })

  it('uses first-pick ownership independently from blue side', () => {
    const firstPickTurn = DRAFT_ORDER.findIndex((turn) => turn.kind === 'pick' && turn.first)
    const usFirst = seriesWithGame('hard', draftGame('us', 'them', { [firstPickTurn]: 'Annie' }))
    const themFirst = seriesWithGame('hard', draftGame('them', 'us', { [firstPickTurn]: 'Annie' }))
    const usFirstResult = poolHealth(usFirst, 0, player)
    const themFirstResult = poolHealth(themFirst, 0, player)

    expect(usFirstResult.available.map(({ champion }) => champion)).toContain('Annie')
    expect(themFirstResult.unavailable.find(({ champion }) => champion === 'Annie')?.reason).toMatchObject({
      kind: 'opponent-pick',
      team: 'them',
    })
    expect(teamOnTurn(themFirst.games[0]!, firstPickTurn)).toBe('them')
  })

  it('prefers the earliest prior lock over current conflicts and keeps all saved entries', () => {
    const series = seriesOf(
      'ironman',
      { themBans: ['Ahri'] },
      { usPicks: ['Ahri'] },
      { usBans: ['Ahri'], themPicks: ['Ahri'] },
    )
    const originalDraft = series.games[2]!.draft
    const result = poolHealth(series, 2, player)
    const ahri = result.unavailable.find((entry) => entry.champion === 'Ahri')

    expect(ahri?.reason).toEqual({ kind: 'lock', gameIndex: 0, team: 'them', turnKind: 'ban' })
    expect(series.games[2]!.draft).toBe(originalDraft)
    expect(series.games[2]!.draft.filter((champion) => champion === 'Ahri')).toHaveLength(2)
  })

  it('chooses the first applicable current-game reason and permits shared champions', () => {
    const game = createGame()
    const usBan = turnsOf(game, 'us', 'ban')[0]!
    const themBan = turnsOf(game, 'them', 'ban')[0]!
    const series = seriesWithGame('hard', draftGame('us', 'them', {
      [usBan]: 'Ahri',
      [themBan]: 'Ahri',
    }))
    const otherPlayer: PlayerPool = {
      role: 'top',
      name: 'Top',
      champions: [{ champion: 'Ahri', level: 'comfort' }],
    }

    const first = poolHealth(series, 0, player).unavailable.find((entry) => entry.champion === 'Ahri')
    const shared = poolHealth(series, 0, otherPlayer).unavailable

    expect(first?.reason).toEqual({ kind: 'ban', gameIndex: 0, team: 'us', turnIndex: usBan })
    expect(shared).toHaveLength(1)
    expect(shared[0]?.champion).toBe('Ahri')
  })

  it('counts available levels and distinguishes all comfort states', () => {
    const empty = { ...player, champions: [] }
    const noComfort = { ...player, champions: [{ champion: 'Annie', level: 'playable' as const }] }
    const oneComfort = { ...player, champions: [{ champion: 'Ahri', level: 'comfort' as const }] }
    const low = { ...player, champions: [
      { champion: 'Ahri', level: 'comfort' as const },
      { champion: 'Azir', level: 'comfort' as const },
    ] }
    const ok = player

    expect(poolHealth(createSeries(3), 0, empty).state).toBe('not set')
    expect(poolHealth(createSeries(3), 0, noComfort)).toMatchObject({
      counts: { comfort: 0, playable: 1 }, state: 'not set',
    })
    expect(poolHealth(createSeries(3), 0, oneComfort).state).toBe('low')
    expect(poolHealth(createSeries(3), 0, low).state).toBe('ok')
    expect(poolHealth(createSeries(3), 0, ok)).toMatchObject({
      counts: { comfort: 2, playable: 1 }, state: 'ok',
    })
  })

  it('becomes out when its only comfort champion is excluded', () => {
    const game = createGame()
    const ban = turnsOf(game, 'us', 'ban')[0]!
    const series = seriesWithGame('off', draftGame('us', 'us', { [ban]: 'Ahri' }))
    const result = poolHealth(series, 0, { ...player, champions: [player.champions[0]!] })

    expect(result).toMatchObject({ counts: { comfort: 0, playable: 0 }, state: 'out' })
  })

  it('evaluates a later game after our own prior-game pick locks in', () => {
    const series = seriesOf('hard', { usPicks: ['Ahri'] })
    const result = poolHealth(series, 1, { ...player, champions: [player.champions[0]!] })

    expect(result.unavailable[0]?.reason).toMatchObject({ kind: 'lock', gameIndex: 0, team: 'us' })
    expect(result.state).toBe('out')
  })

  it('rejects a game outside the series', () => {
    expect(() => poolHealth(createSeries(3), 3, player)).toThrow(RangeError)
  })
})