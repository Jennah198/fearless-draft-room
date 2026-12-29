import { championById } from '../../data/champions'
import { checkPlan, DRAFT_ORDER, teamOnTurn, type ChampionId, type DraftPlan, type DraftPlanAnswerIssue, type DraftPlanCheck, type Series } from '../../rules'

export interface CheckedDraftPlan {
  plan: DraftPlan
  check: DraftPlanCheck
}

export const noPicksLeftMessage = 'Our five picks are in'

export interface DraftPlanAnswerPresentation {
  unavailableAnswers: ReadonlySet<ChampionId>
  reasons: readonly DraftPlanAnswerIssue[]
  completedMessage: string | null
  noPicksLeft: boolean
}

export function draftPlanAnswerPresentation(
  series: Series,
  gameIndex: number,
  plan: DraftPlan,
  check: DraftPlanCheck,
): DraftPlanAnswerPresentation {
  const game = series.games[gameIndex]
  const pickedAnswer = check.state === 'done' && game
    ? plan.answers.find((answer) => DRAFT_ORDER.some((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us' && game.draft[turnIndex] === answer,
    )) ?? null
    : null
  const noPicksLeft = check.state !== 'done' && check.answerReasons.length > 0 &&
    check.answerReasons.every(({ reason }) => reason.type === 'no-picks-left')
  const hideAnswerReasons = check.state === 'done' || noPicksLeft

  return {
    unavailableAnswers: new Set(hideAnswerReasons ? [] : check.answerReasons.map(({ champion }) => champion)),
    reasons: hideAnswerReasons ? [] : check.answerReasons,
    completedMessage: pickedAnswer
      ? `Picked ${championById(pickedAnswer)?.name ?? pickedAnswer}`
      : null,
    noPicksLeft,
  }
}

const stateOrder: Record<DraftPlanCheck['state'], number> = {
  now: 0,
  ready: 1,
  impossible: 2,
  done: 3,
  'not-needed': 4,
}

export function currentPlanGameIndex(series: Series): number {
  const visibleGames = series.games.slice(0, series.bestOf)
  const ownPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
    turn.kind === 'pick' ? [turnIndex] : [],
  )
  const unfinishedIndex = visibleGames.findIndex((game) =>
    ownPickTurns.some((turnIndex) =>
      teamOnTurn(game, turnIndex) === 'us' && game.draft[turnIndex] === null,
    ),
  )
  return unfinishedIndex === -1 ? visibleGames.length - 1 : unfinishedIndex
}

export function checkPlansForGame(
  series: Series,
  gameIndex: number,
  plans: readonly DraftPlan[],
): CheckedDraftPlan[] {
  return orderPlanChecks(plans.map((plan) => ({
    plan,
    check: checkPlan(series, gameIndex, plan),
  })))
}

export function orderPlanChecks(rows: readonly CheckedDraftPlan[]): CheckedDraftPlan[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) =>
      stateOrder[left.row.check.state] - stateOrder[right.row.check.state] || left.index - right.index,
    )
    .map(({ row }) => row)
}