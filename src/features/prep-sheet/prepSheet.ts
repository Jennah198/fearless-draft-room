import { championById } from '../../data/champions'
import {
  locksFor,
  PLAYER_ROLES,
  poolHealth,
  type DraftPlan,
  type DraftPlanAnswerReason,
  DRAFT_ORDER,
  type FearlessMode,
  type Lock,
  type PlayerPool,
  type PlayerRole,
  type PoolHealthReason,
  type Series,
  type Team,
  teamOnTurn,
} from '../../rules'
import { checkPlansForGame } from '../draft-plans/draftPlanPresentation'
import { mostUrgentPoolProblem, type PoolHealthCell } from '../pool-health/urgency'
import { problemText } from '../problemText'

export interface PrepSheetChampion {
  name: string
  reason: string
}

export interface PrepSheetPlayer {
  role: PlayerRole
  playerName: string
  poolSet: boolean
  comfort: readonly string[]
  playable: readonly string[]
  gone: readonly PrepSheetChampion[]
}

export interface PrepSheetPlan {
  id: string
  state: 'now' | 'ready' | 'impossible'
  trigger: string
  playerName: string
  answers: readonly string[]
  unavailableAnswers: readonly PrepSheetChampion[]
}

export interface PrepSheetLockGroup {
  gameIndex: number
  team: Team
  kind: Lock['kind']
  champions: readonly string[]
}

export interface PrepSheetModel {
  gameNumber: number
  bestOf: number
  mode: FearlessMode
  side: 'Blue' | 'Red'
  firstPick: Team
  warning: string | null
  players: readonly PrepSheetPlayer[]
  plans: {
    useful: readonly PrepSheetPlan[]
    impossible: readonly PrepSheetPlan[]
  }
  locks: {
    sameForBoth: boolean
    us: readonly PrepSheetLockGroup[]
    them: readonly PrepSheetLockGroup[]
  }
}

const championName = (id: string) => championById(id)?.name ?? id

export function roleLabel(role: PlayerRole): string {
  return role[0]!.toUpperCase() + role.slice(1)
}

function poolReasonText(
  reason: PoolHealthReason,
  champion: string,
  series: Series,
  gameIndex: number,
): string {
  if (reason.kind === 'lock') {
    return problemText({
      type: 'locked',
      lock: {
        champion,
        gameIndex: reason.gameIndex,
        team: reason.team,
        kind: reason.turnKind,
      },
    }, series, gameIndex)
  }

  return problemText({ type: 'already-in-draft', turnIndex: reason.turnIndex }, series, gameIndex)
}

function answerReasonText(reason: DraftPlanAnswerReason, series: Series, gameIndex: number): string {
  return reason.type === 'no-picks-left'
    ? 'No picks left this game'
    : problemText(reason, series, gameIndex)
}

function sameLocks(left: readonly Lock[], right: readonly Lock[]): boolean {
  return left.length === right.length && left.every((lock, index) => {
    const other = right[index]
    return other !== undefined && lock.champion === other.champion &&
      lock.gameIndex === other.gameIndex && lock.team === other.team && lock.kind === other.kind
  })
}

function groupLocks(locks: readonly Lock[]): PrepSheetLockGroup[] {
  const groups = new Map<string, { gameIndex: number; team: Team; kind: Lock['kind']; champions: string[] }>()
  for (const lock of locks) {
    const key = `${lock.gameIndex}-${lock.team}-${lock.kind}`
    let group = groups.get(key)
    if (!group) {
      group = { gameIndex: lock.gameIndex, team: lock.team, kind: lock.kind, champions: [] }
      groups.set(key, group)
    }
    group.champions.push(championName(lock.champion))
  }
  return [...groups.values()]
}

export function buildPrepSheetModel(
  series: Series,
  gameIndex: number,
  pools: Record<PlayerRole, PlayerPool>,
  plans: readonly DraftPlan[],
): PrepSheetModel {
  const game = series.games[gameIndex]
  if (!game || gameIndex >= series.bestOf) throw new RangeError(`No visible game ${gameIndex} in this series`)

  const cells: PoolHealthCell[] = PLAYER_ROLES.map((role) => ({
    role,
    playerName: pools[role].name,
    gameIndex,
    result: poolHealth(series, gameIndex, pools[role]),
  }))
  const urgent = mostUrgentPoolProblem(cells, series)
  const warning = urgent
    ? urgent.state === 'low'
      ? `${urgent.playerName} is down to one comfort champion: ${urgent.remainingComfortChampion ?? 'unknown champion'}.`
      : `${urgent.playerName} is out of comfort champions.`
    : null

  const ownPicks = new Map(
    game.draft.flatMap((champion, turnIndex) =>
      champion !== null && DRAFT_ORDER[turnIndex]?.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us'
        ? [[champion, turnIndex] as const]
        : [],
    ),
  )
  const playerRows = PLAYER_ROLES.map((role): PrepSheetPlayer => {
    const pool = pools[role]
    const health = poolHealth(series, gameIndex, pool)
    const available = health.available.filter(({ champion }) => !ownPicks.has(champion))
    const unavailable = new Map(health.unavailable.map(({ champion, reason }) => [champion, reason]))
    const gone = pool.champions.flatMap(({ champion }) => {
      const reason = unavailable.get(champion)
      if (reason) {
        return [{
          name: championName(champion),
          reason: poolReasonText(reason, champion, series, gameIndex),
        }]
      }
      const turnIndex = ownPicks.get(champion)
      return turnIndex === undefined
        ? []
        : [{ name: championName(champion), reason: problemText({ type: 'already-in-draft', turnIndex }, series, gameIndex) }]
    })
    return {
      role,
      playerName: pool.name,
      poolSet: pool.champions.length > 0,
      comfort: available.filter((entry) => entry.level === 'comfort').map(({ champion }) => championName(champion)),
      playable: available.filter((entry) => entry.level === 'playable').map(({ champion }) => championName(champion)),
      gone,
    }
  })

  const checkedPlans = checkPlansForGame(series, gameIndex, plans)
  const presentedPlans = checkedPlans.flatMap(({ plan, check }): { state: 'useful' | 'impossible'; value: PrepSheetPlan }[] => {
    if (check.state !== 'now' && check.state !== 'ready' && check.state !== 'impossible') return []
    const unavailable = new Map(check.answerReasons.map(({ champion, reason }) => [champion, reason]))
    const unavailableAnswers = check.state === 'impossible'
      ? plan.answers.flatMap((answer) => {
        const reason = unavailable.get(answer)
        if (!reason) return []
        return [{ name: championName(answer), reason: answerReasonText(reason, series, gameIndex) }]
      })
      : []
    const value: PrepSheetPlan = {
      id: plan.id,
      state: check.state,
      trigger: `If they ${plan.trigger.kind} ${championName(plan.trigger.champion)}`,
      playerName: pools[plan.role].name,
      answers: plan.answers.filter((answer) => !unavailable.has(answer)).map(championName),
      unavailableAnswers,
    }
    return [{ state: check.state === 'impossible' ? 'impossible' : 'useful', value }]
  })

  const us = [...locksFor(series, gameIndex, 'us').values()]
  const them = [...locksFor(series, gameIndex, 'them').values()]

  return {
    gameNumber: gameIndex + 1,
    bestOf: series.bestOf,
    mode: series.mode,
    side: game.blueSide === 'us' ? 'Blue' : 'Red',
    firstPick: game.firstPick,
    warning,
    players: playerRows,
    plans: {
      useful: presentedPlans.filter(({ state }) => state === 'useful').map(({ value }) => value),
      impossible: presentedPlans.filter(({ state }) => state === 'impossible').map(({ value }) => value),
    },
    locks: { sameForBoth: sameLocks(us, them), us: groupLocks(us), them: groupLocks(them) },
  }
}