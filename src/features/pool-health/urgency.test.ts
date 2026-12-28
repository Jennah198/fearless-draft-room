import { describe, expect, it } from 'vitest'
import { mostUrgentPoolProblem, poolHealthHeadline, type PoolHealthCell } from './urgency'
import {
  DRAFT_ORDER,
  PLAYER_ROLES,
  createSeries,
  poolHealth,
  teamOnTurn,
  type PlayerPool,
  type PoolHealthResult,
  type Series,
  type Team,
} from '../../rules'
import { seriesOf } from '../../rules/testSeries'

const health = (
  state: PoolHealthResult['state'],
  champion?: string,
): PoolHealthResult => ({
  available: champion ? [{ champion, level: 'comfort' }] : [],
  unavailable: [],
  counts: { comfort: champion ? 1 : 0, playable: 0 },
  state,
})

const cell = (
  role: PoolHealthCell['role'],
  gameIndex: number,
  state: PoolHealthResult['state'],
  champion?: string,
): PoolHealthCell => ({
  role,
  playerName: role[0]!.toUpperCase() + role.slice(1),
  gameIndex,
  result: health(state, champion),
})

const readyCell = (role: PoolHealthCell['role'], gameIndex: number): PoolHealthCell => ({
  role,
  playerName: role[0]!.toUpperCase() + role.slice(1),
  gameIndex,
  result: { ...health('ok'), counts: { comfort: 2, playable: 0 } },
})

function seriesWithPickCounts(
  firstPick: Team,
  ourPickCounts: readonly number[],
  theirPickCounts: readonly number[] = [],
): Series {
  const series = createSeries(5)
  const games = series.games.map((game, gameIndex) => {
    const configuredGame = {
      ...game,
      firstPick,
      blueSide: firstPick === 'us' ? 'them' as const : 'us' as const,
    }
    const draft = [...game.draft]
    const ownPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(configuredGame, turnIndex) === 'us' ? [turnIndex] : [],
    )
    const opponentPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(configuredGame, turnIndex) === 'them' ? [turnIndex] : [],
    )
    ownPickTurns.slice(0, ourPickCounts[gameIndex] ?? 0).forEach((turnIndex, pickIndex) => {
      draft[turnIndex] = (['Ahri', 'Azir', 'Annie', 'Lux', 'Zed'] as const)[pickIndex]!
    })
    opponentPickTurns.slice(0, theirPickCounts[gameIndex] ?? 0).forEach((turnIndex, pickIndex) => {
      draft[turnIndex] = (['Ashe', 'Garen', 'Jinx', 'Nami', 'Orianna'] as const)[pickIndex]!
    })
    return { ...configuredGame, draft }
  })
  return { ...series, games }
}

describe('mostUrgentPoolProblem', () => {
  it('chooses the earliest problem game before a worse state in a later game', () => {
    expect(mostUrgentPoolProblem([
      cell('mid', 3, 'out'),
      cell('top', 1, 'low', 'Ahri'),
    ], createSeries(5))).toMatchObject({ role: 'top', gameIndex: 1, state: 'low', remainingComfortChampion: 'Ahri' })
  })

  it('chooses out before low in one game, then uses fixed player order for ties', () => {
    expect(mostUrgentPoolProblem([
      cell('mid', 2, 'low', 'Ahri'),
      cell('jungle', 2, 'out'),
      cell('top', 2, 'out'),
    ], createSeries(5))).toMatchObject({ role: 'top', gameIndex: 2, state: 'out' })
  })

  it('returns a neutral result when there is no low or out state', () => {
    expect(mostUrgentPoolProblem([
      cell('top', 0, 'not set'),
      cell('mid', 0, 'ok'),
    ], createSeries(5))).toBeNull()
  })

  it('hides the headline when no pools are entered and confirms fully healthy pools', () => {
    const series = createSeries(5)
    const cells = PLAYER_ROLES.map((role) => readyCell(role, 0))

    expect(poolHealthHeadline(cells, series, false)).toBeNull()
    expect(poolHealthHeadline(cells, series, true)).toBe('Every player has at least two comfort champions left.')
  })

  it('uses neutral copy when a player has no comfort pool, including playable-only pools', () => {
    const series = createSeries(5)
    const cells = PLAYER_ROLES.map((role) => role === 'mid'
      ? {
        ...cell(role, 0, 'not set'),
        result: { ...health('not set'), counts: { comfort: 0, playable: 2 } },
      }
      : readyCell(role, 0))

    expect(poolHealthHeadline(cells, series, true)).toBe('No warnings for the pools entered so far.')
  })

  it.each<Team>(['us', 'them'])(
    'skips a completed game and warns on the next incomplete game when %s has first pick',
    (firstPick) => {
      const series = seriesWithPickCounts(firstPick, [5, 4])

      expect(mostUrgentPoolProblem([
        cell('top', 0, 'out'),
        cell('mid', 1, 'low', 'Ahri'),
      ], series)).toMatchObject({ role: 'mid', gameIndex: 1, state: 'low' })
    },
  )

  it.each<Team>(['us', 'them'])(
    'does not treat four of our picks or five opposing picks as game completion when %s has first pick',
    (firstPick) => {
      const series = seriesWithPickCounts(firstPick, [4], [5])

      expect(mostUrgentPoolProblem([
        cell('top', 0, 'out'),
        cell('mid', 1, 'low', 'Ahri'),
      ], series)).toMatchObject({ role: 'top', gameIndex: 0, state: 'out' })
    },
  )

  it('returns neutral when every visible game is complete for our team', () => {
    const series = seriesWithPickCounts('us', [5, 5, 5, 5, 5])
    const cells = series.games.map((_, gameIndex) => cell('top', gameIndex, 'out'))

    expect(mostUrgentPoolProblem(cells, series)).toBeNull()
  })

  it('bases the healthy headline only on unfinished games', () => {
    const series = seriesWithPickCounts('us', [5, 0])
    const cells = [
      cell('top', 0, 'out'),
      ...PLAYER_ROLES.map((role) => readyCell(role, 1)),
    ]

    expect(poolHealthHeadline(cells, series, true)).toBe('Every player has at least two comfort champions left.')
  })

  it('keeps earliest-game priority among incomplete games after completed games are skipped', () => {
    const series = seriesWithPickCounts('us', [5, 0, 0])

    expect(mostUrgentPoolProblem([
      cell('top', 0, 'out'),
      cell('jungle', 1, 'low', 'Vi'),
      cell('mid', 2, 'out'),
    ], series)).toMatchObject({ role: 'jungle', gameIndex: 1, state: 'low' })
  })

  it('names the last of three comfort champions in game three, then reports out after its ban', () => {
    const mid: PlayerPool = {
      role: 'mid',
      name: 'Mid',
      champions: [
        { champion: 'Ahri', level: 'comfort' },
        { champion: 'Azir', level: 'comfort' },
        { champion: 'Annie', level: 'comfort' },
      ],
    }
    const afterTwoPicks = seriesOf('hard', { usPicks: ['Ahri'] }, { usPicks: ['Azir'] })
    const lowCells = afterTwoPicks.games.slice(0, 3).map((_, gameIndex) => ({
      role: 'mid' as const,
      playerName: 'Mid',
      gameIndex,
      result: poolHealth(afterTwoPicks, gameIndex, mid),
    }))

    expect(mostUrgentPoolProblem(lowCells, afterTwoPicks)).toMatchObject({
      playerName: 'Mid', gameIndex: 2, state: 'low', remainingComfortChampion: 'Annie',
    })

    const lastBanned = seriesOf(
      'hard',
      { usPicks: ['Ahri'] },
      { usPicks: ['Azir'] },
      { usBans: ['Annie'] },
    )
    const outCells = lastBanned.games.slice(0, 3).map((_, gameIndex) => ({
      role: 'mid' as const,
      playerName: 'Mid',
      gameIndex,
      result: poolHealth(lastBanned, gameIndex, mid),
    }))

    expect(mostUrgentPoolProblem(outCells, lastBanned)).toMatchObject({
      playerName: 'Mid', gameIndex: 2, state: 'out',
    })
  })
})