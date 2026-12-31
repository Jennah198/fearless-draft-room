import { describe, expect, it } from 'vitest'
import { createSeries, placeChampion } from '../../rules'
import type {
  ChampionPickTendency,
  LcsStage,
  LcsStageTendencies,
  LcsTeamTendencies,
} from '../../data/lcsTendencies'
import type { PlayerPool, PlayerRole } from '../../rules'
import {
  howTheyChange,
  scoutingLists,
  whatThisMeansForUs,
} from './scoutingPresentation'

const tendency = (id: string, count: number, open: number): ChampionPickTendency => ({ id, count, open, wins: 0 })

function stage(overrides: Partial<LcsStageTendencies> = {}): LcsStageTendencies {
  return {
    games: 0,
    wins: 0,
    series: 0,
    bansByTeam: [],
    bansAgainstTeam: [],
    picksByTeam: [],
    ...overrides,
    firstPick: overrides.firstPick ?? { games: 0, champions: [] },
  }
}

function team(stages: Partial<Record<LcsStage, LcsStageTendencies>> = {}): LcsTeamTendencies {
  return {
    name: 'Test Team',
    stages: {
      all: stages.all ?? stage(),
      game1: stages.game1 ?? stage(),
      game2: stages.game2 ?? stage(),
      games3to5: stages.games3to5 ?? stage(),
    },
  }
}

function player(role: PlayerRole, name: string, champions: PlayerPool['champions'] = []): PlayerPool {
  return { role, name, champions }
}

function pools(): Record<PlayerRole, PlayerPool> {
  return {
    top: player('top', 'Top'),
    jungle: player('jungle', 'Jungle'),
    mid: player('mid', 'Mid'),
    bot: player('bot', 'Bot'),
    support: player('support', 'Support'),
  }
}

describe('scouting presentation', () => {
  it('builds the four tendency lists with five rows and open-game shares', () => {
    const champions = ['Ahri', 'Aatrox', 'Akali', 'Alistar', 'Amumu', 'Annie'].map((id, index) =>
      tendency(id, 7 - index, 10),
    )
    const lists = scoutingLists(stage({
      bansByTeam: champions,
      picksByTeam: champions,
      bansAgainstTeam: champions,
      firstPick: { games: 10, champions },
    }))

    expect(lists.map(({ title }) => title)).toEqual([
      'They ban',
      'They pick',
      'Their first pick',
      'Banned against them',
    ])
    expect(lists.every(({ champions: rows }) => rows.length === 5)).toBe(true)
    expect(lists[0]?.champions[0]).toMatchObject({ id: 'Ahri', name: 'Ahri', percentage: 70 })
  })

  it('prioritizes last comfort champions, ignores unavailable and low-risk entries, and filters gone plan answers', () => {
    const opponent = team({ all: stage({
      bansByTeam: [
        tendency('Orianna', 5, 20),
        tendency('Ahri', 10, 20),
        tendency('Syndra', 9, 20),
        tendency('Viktor', 5, 40),
        tendency('Azir', 2, 10),
      ],
    }) })
    let series = createSeries(3)
    const firstGamePick = placeChampion(series, 0, 6, 'Syndra')
    if (!firstGamePick.ok) throw new Error('Expected the first-game pick to be legal')
    series = firstGamePick.series
    const ownPools = pools()
    ownPools.top = player('top', 'Top', [
      { champion: 'Ahri', level: 'comfort' },
      { champion: 'Viktor', level: 'comfort' },
    ])
    ownPools.mid = player('mid', 'Lulit', [
      { champion: 'Orianna', level: 'comfort' },
      { champion: 'Syndra', level: 'comfort' },
    ])
    const plans = [{
      id: 'orianna-answer',
      trigger: { kind: 'ban' as const, champion: 'Orianna' },
      role: 'mid' as const,
      answers: ['Syndra', 'Azir'],
    }, {
      id: 'orianna-second-answer',
      trigger: { kind: 'ban' as const, champion: 'Orianna' },
      role: 'mid' as const,
      answers: ['Viktor'],
    }]

    const result = whatThisMeansForUs(opponent, 'all', series, 1, ownPools, plans)

    expect(result.kind).toBe('risks')
    if (result.kind !== 'risks') return
    expect(result.risks.map(({ champion }) => champion)).toEqual(['Orianna', 'Ahri'])
    expect(result.risks[0]).toMatchObject({
      playerName: 'Lulit',
      isLastComfort: true,
      planExists: true,
      planAnswers: ['Azir', 'Viktor'],
      percentage: 25,
    })
    expect(result.risks[1]?.isLastComfort).toBe(false)
  })

  it('distinguishes no matching plan from a plan whose answers are all gone', () => {
    let series = createSeries(3)
    const firstGamePick = placeChampion(series, 0, 6, 'Syndra')
    if (!firstGamePick.ok) throw new Error('Expected the first-game pick to be legal')
    series = firstGamePick.series
    const ownPools = pools()
    ownPools.mid = player('mid', 'Mid', [{ champion: 'Orianna', level: 'comfort' }])
    const opponent = team({ all: stage({ bansByTeam: [tendency('Orianna', 5, 20)] }) })
    const plan = {
      id: 'orianna-answer',
      trigger: { kind: 'ban' as const, champion: 'Orianna' },
      role: 'mid' as const,
      answers: ['Syndra'],
    }

    const withoutPlan = whatThisMeansForUs(opponent, 'all', series, 1, ownPools, [])
    const exhaustedPlan = whatThisMeansForUs(opponent, 'all', series, 1, ownPools, [plan])

    expect(withoutPlan.kind).toBe('risks')
    if (withoutPlan.kind !== 'risks') return
    expect(withoutPlan.risks[0]).toMatchObject({ planExists: false, planAnswers: [] })
    expect(exhaustedPlan.kind).toBe('risks')
    if (exhaustedPlan.kind !== 'risks') return
    expect(exhaustedPlan.risks[0]).toMatchObject({ planExists: true, planAnswers: [] })
  })

  it('distinguishes no pools from no qualifying bans', () => {
    const opponent = team()
    const emptyPools = pools()
    expect(whatThisMeansForUs(opponent, 'all', createSeries(3), 0, emptyPools, []).kind).toBe('no-pools')

    emptyPools.mid = player('mid', 'Mid', [{ champion: 'Ahri', level: 'comfort' }])
    expect(whatThisMeansForUs(opponent, 'all', createSeries(3), 0, emptyPools, []).kind).toBe('none')
  })

  it('compares game 1 with games 3 to 5 and marks champions outside the game 1 top eight', () => {
    const opponent = team({
      game1: stage({
        games: 5,
        bansByTeam: [tendency('Ahri', 1, 8)],
        picksByTeam: [tendency('Ahri', 2, 10)],
      }),
      games3to5: stage({
        games: 5,
        bansByTeam: [tendency('Ahri', 9, 20), tendency('Syndra', 8, 16)],
        picksByTeam: [tendency('Syndra', 10, 20)],
      }),
    })

    const result = howTheyChange(opponent)

    expect(result.available).toBe(true)
    expect(result.bans).toEqual([
      { champion: 'Ahri', name: 'Ahri', game1Percentage: 13, games3to5Percentage: 45 },
      { champion: 'Syndra', name: 'Syndra', game1Percentage: null, games3to5Percentage: 50 },
    ])
    expect(result.picks[0]).toMatchObject({ champion: 'Syndra', game1Percentage: null, games3to5Percentage: 50 })
  })

  it('explains which stage is too small for a comparison', () => {
    const result = howTheyChange(team({
      game1: stage({ games: 4 }),
      games3to5: stage({ games: 8 }),
    }))

    expect(result.available).toBe(false)
    expect(result.message).toContain('4 in Game 1, 8 in games 3 to 5')
  })
})