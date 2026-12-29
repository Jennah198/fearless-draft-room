import { describe, expect, it } from 'vitest'
import { createExample } from '../../data/example'
import { DRAFT_ORDER, createSeries, type DraftPlan, type DraftPlanCheck, teamOnTurn } from '../../rules'
import {
  currentPlanGameIndex,
  draftPlanAnswerPresentation,
  noPicksLeftMessage,
  orderPlanChecks,
} from './draftPlanPresentation'

const row = (id: string, state: DraftPlanCheck['state']) => ({
  plan: {
    id,
    trigger: { kind: 'ban' as const, champion: 'Orianna' as const },
    role: 'mid' as const,
    answers: ['Syndra' as const],
  } satisfies DraftPlan,
  check: { state, bestAnswer: null, answerReasons: [] } satisfies DraftPlanCheck,
})

describe('draft plan presentation', () => {
  it('uses the first visible game without all of our picks, or the last visible game when complete', () => {
    const example = createExample()
    expect(currentPlanGameIndex(example.series)).toBe(2)

    const series = createSeries(3)
    const allPicksFilled = {
      ...series,
      games: series.games.map((game, gameIndex) => gameIndex < series.bestOf
        ? {
            ...game,
            draft: game.draft.map((champion, turnIndex) =>
              DRAFT_ORDER[turnIndex]!.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us'
                ? 'Ahri'
                : champion,
            ),
          }
        : game),
    }
    expect(currentPlanGameIndex(allPicksFilled)).toBe(2)
  })

  it('orders states by urgency while preserving saved order within each state', () => {
    const rows = [
      row('done-first', 'done'),
      row('not-needed', 'not-needed'),
      row('impossible-first', 'impossible'),
      row('ready-first', 'ready'),
      row('now', 'now'),
      row('ready-second', 'ready'),
      row('impossible-second', 'impossible'),
      row('done-second', 'done'),
    ]

    expect(orderPlanChecks(rows).map(({ plan }) => plan.id)).toEqual([
      'now',
      'ready-first',
      'ready-second',
      'impossible-first',
      'impossible-second',
      'done-first',
      'done-second',
      'not-needed',
    ])
  })

  it('says which answer was picked without crossing it out or listing reasons', () => {
    const series = createSeries(3)
    const game = series.games[0]!
    const pickedTurnIndex = DRAFT_ORDER.findIndex((turn, turnIndex) =>
      turn.kind === 'pick' && teamOnTurn(game, turnIndex) === 'us',
    )
    const completedSeries = {
      ...series,
      games: series.games.map((currentGame, gameIndex) => gameIndex === 0
        ? { ...currentGame, draft: currentGame.draft.map((champion, turnIndex) => turnIndex === pickedTurnIndex ? 'Syndra' : champion) }
        : currentGame),
    }
    const presentation = draftPlanAnswerPresentation(
      completedSeries,
      0,
      row('done', 'done').plan,
      { state: 'done', bestAnswer: null, answerReasons: [{ champion: 'Viktor', reason: { type: 'no-picks-left' } }] },
    )

    expect(presentation.completedMessage).toBe('Picked Syndra')
    expect([...presentation.unavailableAnswers]).toEqual([])
    expect(presentation.reasons).toEqual([])
    expect(presentation.noPicksLeft).toBe(false)
  })

  it('says our picks are in once without crossing out each answer', () => {
    const series = createSeries(3)
    const plan = row('impossible', 'impossible').plan
    const presentation = draftPlanAnswerPresentation(series, 0, plan, {
      state: 'impossible',
      bestAnswer: null,
      answerReasons: plan.answers.map((champion) => ({ champion, reason: { type: 'no-picks-left' } })),
    })

    expect(presentation.noPicksLeft).toBe(true)
    expect(noPicksLeftMessage).toBe('Our five picks are in')
    expect([...presentation.unavailableAnswers]).toEqual([])
    expect(presentation.reasons).toEqual([])
  })
})