import { championById } from '../../data/champions'
import type { Cloud9Pools } from '../../data/cloud9Pools'
import {
  PLAYER_ROLES,
  checkPlan,
  poolHealth,
  type ChampionId,
  type DraftPlan,
  type PlayerPool,
  type PlayerRole,
  type Series,
} from '../../rules'
import type {
  ChampionTendency,
  ChampionPickTendency,
  LcsStage,
  LcsStageTendencies,
  LcsTeamTendencies,
} from '../../data/lcsTendencies'

export interface ScoutingRow extends ChampionTendency {
  name: string
  percentage: number
  result?: string
}

export interface ScoutingList {
  key: 'bansByTeam' | 'picksByTeam' | 'firstPick' | 'bansAgainstTeam'
  title: string
  champions: readonly ScoutingRow[]
}

export function pickResult(pick: ChampionPickTendency): string {
  return pick.count < 5 ? 'too few games to judge' : `won ${pick.wins} of ${pick.count}`
}

export function stageResult(stage: LcsStageTendencies, stageName: LcsStage): string {
  return `Won ${stage.wins} of ${stage.games} games${stageName === 'all' ? '' : ' in this stage'}.`
}

export function scoutingLists(stage: LcsStageTendencies, isCloud9 = false): ScoutingList[] {
  return [
    { key: 'bansByTeam', title: isCloud9 ? 'We ban' : 'They ban', champions: rows(stage.bansByTeam) },
    { key: 'picksByTeam', title: isCloud9 ? 'We pick' : 'They pick', champions: rows(stage.picksByTeam).map((row, index) => ({ ...row, result: pickResult(stage.picksByTeam[index]!) })) },
    { key: 'firstPick', title: isCloud9 ? 'Our first pick' : 'Their first pick', champions: rows(stage.firstPick.champions) },
    { key: 'bansAgainstTeam', title: isCloud9 ? 'Banned against us' : 'Banned against them', champions: rows(stage.bansAgainstTeam) },
  ]
}

function rows(champions: readonly ChampionTendency[]): ScoutingRow[] {
  return champions.slice(0, 5).map((champion) => ({
    ...champion,
    name: championById(champion.id)?.name ?? champion.id,
    percentage: percentage(champion),
  }))
}

function percentage(champion: ChampionTendency): number {
  return champion.open > 0 ? Math.round((champion.count / champion.open) * 100) : 0
}

export interface BanRisk {
  champion: ChampionId
  championName: string
  playerName: string
  count: number
  open: number
  percentage: number
  isLastComfort: boolean
  planExists: boolean
  planAnswers: readonly string[]
}

export type WhatThisMeans =
  | { kind: 'no-pools' }
  | { kind: 'none' }
  | { kind: 'risks'; risks: readonly BanRisk[] }

export function whatThisMeansForUs(
  opponent: LcsTeamTendencies,
  stageName: LcsStage,
  series: Series,
  gameIndex: number,
  pools: Record<PlayerRole, PlayerPool>,
  plans: readonly DraftPlan[],
): WhatThisMeans {
  const hasPools = PLAYER_ROLES.some((role) => pools[role].champions.length > 0)
  if (!hasPools) return { kind: 'no-pools' }

  const bans = opponent.stages[stageName].bansByTeam
  const risks: (BanRisk & { roleOrder: number })[] = []
  PLAYER_ROLES.forEach((role, roleOrder) => {
    const player = pools[role]
    const health = poolHealth(series, gameIndex, player)
    const freeComfort = health.available.filter((entry) => entry.level === 'comfort')
    for (const entry of freeComfort) {
      const tendency = bans.find(({ id }) => id === entry.champion)
      if (!tendency || tendency.count < 3 || tendency.open === 0 || tendency.count / tendency.open < 0.2) continue

      const matchingPlans = plans.filter((plan) =>
        plan.role === role && plan.trigger.kind === 'ban' && plan.trigger.champion === entry.champion,
      )
      const planAnswers = [...new Set(matchingPlans.flatMap((plan) => {
          const check = checkPlan(series, gameIndex, plan)
          const gone = new Set(check.answerReasons
            .filter(({ reason }) => reason.type !== 'no-picks-left')
            .map(({ champion }) => champion))
          return plan.answers.filter((answer) => !gone.has(answer))
        }))]

      risks.push({
        champion: entry.champion,
        championName: championById(entry.champion)?.name ?? entry.champion,
        playerName: player.name,
        count: tendency.count,
        open: tendency.open,
        percentage: percentage(tendency),
        isLastComfort: freeComfort.length === 1,
        planExists: matchingPlans.length > 0,
        planAnswers: planAnswers.map((answer) => championById(answer)?.name ?? answer),
        roleOrder,
      })
    }
  })

  risks.sort((left, right) =>
    Number(right.isLastComfort) - Number(left.isLastComfort) ||
    right.percentage - left.percentage ||
    right.count - left.count ||
    left.champion.localeCompare(right.champion) ||
    left.roleOrder - right.roleOrder,
  )

  return risks.length
    ? { kind: 'risks', risks: risks.slice(0, 4).map(({ roleOrder: _roleOrder, ...risk }) => risk) }
    : { kind: 'none' }
}

const roleDescriptions: Record<PlayerRole, string> = {
  top: 'top laner',
  jungle: 'jungler',
  mid: 'mid laner',
  bot: 'bot laner',
  support: 'support',
}

export interface Cloud9Ban {
  champion: ChampionId
  name: string
  role: PlayerRole
  roleDescription: string
  count: number
  open: number
  percentage: number
}

export function whatOpponentsKnow(stage: LcsStageTendencies, pools: Cloud9Pools): {
  bans: Cloud9Ban[]
  firstPick: ScoutingRow | null
} {
  const bans = PLAYER_ROLES.flatMap((role) => pools.roles[role].champions
    .filter((entry) => entry.level === 'comfort')
    .flatMap((entry) => {
      const ban = stage.bansAgainstTeam.find(({ id }) => id === entry.id)
      if (!ban || ban.count < 3 || ban.open <= 0 || ban.count / ban.open < 0.2) return []
      return [{
        champion: entry.id,
        name: championById(entry.id)?.name ?? entry.id,
        role,
        roleDescription: roleDescriptions[role],
        count: ban.count,
        open: ban.open,
        percentage: percentage(ban),
      }]
    }))
  bans.sort((left, right) =>
    right.count / right.open - left.count / left.open ||
    right.count - left.count || left.champion.localeCompare(right.champion) ||
    PLAYER_ROLES.indexOf(left.role) - PLAYER_ROLES.indexOf(right.role),
  )
  const first = stage.firstPick.champions.filter(({ count }) => count >= 3).sort((left, right) =>
    right.count - left.count || left.id.localeCompare(right.id),
  )[0]
  return { bans: bans.slice(0, 4), firstPick: first ? rows([first])[0]! : null }
}

export interface StageChangeRow {
  champion: ChampionId
  name: string
  game1Percentage: number | null
  games3to5Percentage: number
}

export interface StageChanges {
  available: boolean
  message: string | null
  bans: readonly StageChangeRow[]
  picks: readonly StageChangeRow[]
}

export function howTheyChange(team: LcsTeamTendencies): StageChanges {
  const game1 = team.stages.game1
  const games3to5 = team.stages.games3to5
  if (game1.games < 5 || games3to5.games < 5) {
    return {
      available: false,
      message: `Not enough data to compare Game 1 with games 3 to 5: at least 5 games in each stage are needed (${game1.games} in Game 1, ${games3to5.games} in games 3 to 5).`,
      bans: [],
      picks: [],
    }
  }

  return {
    available: true,
    message: null,
    bans: stageChangeRows(games3to5.bansByTeam, game1.bansByTeam),
    picks: stageChangeRows(games3to5.picksByTeam, game1.picksByTeam),
  }
}

function stageChangeRows(
  lateChampions: readonly ChampionTendency[],
  game1Champions: readonly ChampionTendency[],
): StageChangeRow[] {
  return lateChampions.slice(0, 5).map((late) => {
    const early = game1Champions.find(({ id }) => id === late.id)
    return {
      champion: late.id,
      name: championById(late.id)?.name ?? late.id,
      game1Percentage: early ? percentage(early) : null,
      games3to5Percentage: percentage(late),
    }
  })
}