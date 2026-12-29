import { DRAFT_ORDER, teamOnTurn } from './draftOrder'
import { findProblem, type Problem } from './placement'
import type { PlayerRole } from './poolHealth'
import { gameAt } from './series'
import type { ChampionId, Series } from './types'

export interface DraftPlan {
  id: string
  trigger: { kind: 'ban' | 'pick'; champion: ChampionId }
  role: PlayerRole
  answers: readonly ChampionId[]
}

export type DraftPlanState = 'not-needed' | 'done' | 'impossible' | 'now' | 'ready'

export type DraftPlanAnswerReason = Problem | { type: 'no-picks-left' }

export interface DraftPlanAnswerIssue {
  champion: ChampionId
  reason: DraftPlanAnswerReason
}

export interface DraftPlanCheck {
  state: DraftPlanState
  bestAnswer: ChampionId | null
  answerReasons: readonly DraftPlanAnswerIssue[]
}

/** Checks a saved plan against the current draft without changing the series. */
export function checkPlan(series: Series, gameIndex: number, plan: DraftPlan): DraftPlanCheck {
  const game = gameAt(series, gameIndex)
  const ownPickTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
    turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us' ? [turnIndex] : [],
  )
  const triggerTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
    turn.kind === plan.trigger.kind && teamOnTurn(game, turnIndex) === 'them' ? [turnIndex] : [],
  )
  const triggerHappened = triggerTurns.some((turnIndex) => game.draft[turnIndex] === plan.trigger.champion)
  const triggerCanStillHappen = !triggerHappened && triggerTurns.some((turnIndex) =>
    game.draft[turnIndex] === null && findProblem(series, gameIndex, turnIndex, plan.trigger.champion) === null,
  )

  const answerWasPicked = ownPickTurns.some((turnIndex) => plan.answers.includes(game.draft[turnIndex] ?? ''))
  const emptyPickTurns = ownPickTurns.filter((turnIndex) => game.draft[turnIndex] === null)
  const answerReasons: DraftPlanAnswerIssue[] = []
  let bestAnswer: ChampionId | null = null

  for (const answer of plan.answers) {
    if (emptyPickTurns.length === 0) {
      answerReasons.push({ champion: answer, reason: { type: 'no-picks-left' } })
      continue
    }

    const problems = emptyPickTurns.map((turnIndex) => findProblem(series, gameIndex, turnIndex, answer))
    if (problems.some((problem) => problem === null)) {
      bestAnswer ??= answer
    } else {
      answerReasons.push({ champion: answer, reason: problems[0]! })
    }
  }

  let state: DraftPlanState
  if (!triggerHappened && !triggerCanStillHappen) {
    state = 'not-needed'
  } else if (triggerHappened && answerWasPicked) {
    state = 'done'
  } else if (bestAnswer === null) {
    state = 'impossible'
  } else if (triggerHappened) {
    state = 'now'
  } else {
    state = 'ready'
  }

  return { state, bestAnswer, answerReasons }
}