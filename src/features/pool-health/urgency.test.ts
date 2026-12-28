import { describe, expect, it } from 'vitest'
import { mostUrgentPoolProblem, type PoolHealthCell } from './urgency'
import { poolHealth, type PlayerPool, type PoolHealthResult } from '../../rules'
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

describe('mostUrgentPoolProblem', () => {
  it('chooses the earliest problem game before a worse state in a later game', () => {
    expect(mostUrgentPoolProblem([
      cell('mid', 3, 'out'),
      cell('top', 1, 'low', 'Ahri'),
    ])).toMatchObject({ role: 'top', gameIndex: 1, state: 'low', remainingComfortChampion: 'Ahri' })
  })

  it('chooses out before low in one game, then uses fixed player order for ties', () => {
    expect(mostUrgentPoolProblem([
      cell('mid', 2, 'low', 'Ahri'),
      cell('jungle', 2, 'out'),
      cell('top', 2, 'out'),
    ])).toMatchObject({ role: 'top', gameIndex: 2, state: 'out' })
  })

  it('returns a neutral result when there is no low or out state', () => {
    expect(mostUrgentPoolProblem([
      cell('top', 0, 'not set'),
      cell('mid', 0, 'ok'),
    ])).toBeNull()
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

    expect(mostUrgentPoolProblem(lowCells)).toMatchObject({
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

    expect(mostUrgentPoolProblem(outCells)).toMatchObject({
      playerName: 'Mid', gameIndex: 2, state: 'out',
    })
  })
})