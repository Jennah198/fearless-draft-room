import { describe, expect, it } from 'vitest'
import { championById } from './champions'
import { createExample } from './example'
import { mostUrgentPoolProblem } from '../features/pool-health/urgency'
import {
  DRAFT_ORDER,
  PLAYER_ROLES,
  findConflicts,
  poolHealth,
} from '../rules'

describe('example data', () => {
  it('uses the exact five task pools and catalog champion IDs', () => {
    const { pools } = createExample()

    expect(PLAYER_ROLES.map((role) => pools[role])).toEqual([
      {
        role: 'top',
        name: 'Abel',
        champions: [
          { champion: 'Gnar', level: 'comfort' },
          { champion: 'Aatrox', level: 'comfort' },
          { champion: 'Ornn', level: 'comfort' },
          { champion: 'Renekton', level: 'playable' },
          { champion: 'KSante', level: 'playable' },
        ],
      },
      {
        role: 'jungle',
        name: 'Sami',
        champions: [
          { champion: 'Vi', level: 'comfort' },
          { champion: 'Sejuani', level: 'comfort' },
          { champion: 'XinZhao', level: 'comfort' },
          { champion: 'Maokai', level: 'playable' },
          { champion: 'MonkeyKing', level: 'playable' },
        ],
      },
      {
        role: 'mid',
        name: 'Lulit',
        champions: [
          { champion: 'Ahri', level: 'comfort' },
          { champion: 'Azir', level: 'comfort' },
          { champion: 'Orianna', level: 'comfort' },
          { champion: 'Syndra', level: 'playable' },
          { champion: 'Viktor', level: 'playable' },
        ],
      },
      {
        role: 'bot',
        name: 'Dawit',
        champions: [
          { champion: 'Jinx', level: 'comfort' },
          { champion: 'Kaisa', level: 'comfort' },
          { champion: 'Ezreal', level: 'comfort' },
          { champion: 'Ashe', level: 'playable' },
          { champion: 'Xayah', level: 'playable' },
        ],
      },
      {
        role: 'support',
        name: 'Hana',
        champions: [
          { champion: 'Rell', level: 'comfort' },
          { champion: 'Nautilus', level: 'comfort' },
          { champion: 'Rakan', level: 'comfort' },
          { champion: 'Leona', level: 'playable' },
          { champion: 'Alistar', level: 'playable' },
        ],
      },
    ])
    expect(Object.values(pools).flatMap((pool) => pool.champions).every(
      ({ champion }) => championById(champion) !== undefined,
    )).toBe(true)
  })

  it('builds two conflict-free completed games and warns that Orianna remains in game 3', () => {
    const { series, pools } = createExample()
    const ownPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
      turn.kind === 'pick' && turn.first ? [turnIndex] : [],
    )
    const cells = PLAYER_ROLES.flatMap((role) => series.games.slice(0, series.bestOf).map((_, gameIndex) => ({
      role,
      playerName: pools[role].name,
      gameIndex,
      result: poolHealth(series, gameIndex, pools[role]),
    })))

    expect(series).toMatchObject({ bestOf: 5, mode: 'hard' })
    expect(series.games).toHaveLength(5)
    expect(series.games.slice(0, 2).every((game) =>
      game.draft.length === DRAFT_ORDER.length && game.draft.every((champion) => champion !== null),
    )).toBe(true)
    expect(series.games[0]?.draft[ownPickTurns[0]!]).toBe('Ahri')
    expect(series.games[1]?.draft[ownPickTurns[0]!]).toBe('Azir')
    expect(findConflicts(series)).toEqual([])
    expect(mostUrgentPoolProblem(cells, series)).toMatchObject({
      role: 'mid',
      playerName: 'Lulit',
      gameIndex: 2,
      state: 'low',
      remainingComfortChampion: 'Orianna',
    })
  })
})