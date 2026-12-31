import type { ChampionId } from '../rules'
import data from './lcsTendencies.json'

export type LcsStage = 'all' | 'game1' | 'game2' | 'games3to5'

export interface ChampionTendency {
  id: ChampionId
  count: number
  open: number
}

export interface ChampionPickTendency extends ChampionTendency {
  wins: number
}

export interface LcsStageTendencies {
  games: number
  wins: number
  series: number
  bansByTeam: readonly ChampionTendency[]
  bansAgainstTeam: readonly ChampionTendency[]
  picksByTeam: readonly ChampionPickTendency[]
  firstPick: {
    games: number
    champions: readonly ChampionTendency[]
  }
}

export interface LcsTeamTendencies {
  name: string
  stages: Record<LcsStage, LcsStageTendencies>
}

export interface LcsTendencies {
  season: string
  firstMatchDate: string
  lastMatchDate: string
  series: number
  games: number
  source: string
  teams: readonly LcsTeamTendencies[]
}

export const lcsTendencies: LcsTendencies = data