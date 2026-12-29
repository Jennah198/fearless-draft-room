import { describe, expect, it } from 'vitest'
import { createExample } from '../../data/example'
import { DRAFT_ORDER, createSeries, type DraftPlan, type DraftPlanCheck, teamOnTurn } from '../../rules'
import { currentPlanGameIndex, orderPlanChecks } from './draftPlanPresentation'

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
})