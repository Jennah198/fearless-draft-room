import { checkPlan, DRAFT_ORDER, teamOnTurn, type DraftPlan, type DraftPlanCheck, type Series } from '../../rules'

export interface CheckedDraftPlan {
  plan: DraftPlan
  check: DraftPlanCheck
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