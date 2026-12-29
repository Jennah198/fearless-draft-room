import { Fragment, useMemo, useRef, useState } from 'react'
import { championById } from '../../data/champions'
import { type DraftPlanAnswerReason, type DraftPlanState, type Series } from '../../rules'
import { usePlanStore } from '../../store/planStore'
import { usePoolStore } from '../../store/poolStore'
import { useSeriesStore } from '../../store/seriesStore'
import { problemText } from '../problemText'
import { DraftPlanEditor } from './DraftPlanEditor'
import {
  checkPlansForGame,
  currentPlanGameIndex,
  draftPlanAnswerPresentation,
  noPicksLeftMessage,
} from './draftPlanPresentation'

const stateLabels: Record<DraftPlanState, string> = {
  now: 'Now',
  ready: 'Ready',
  impossible: 'Impossible',
  done: 'Done',
  'not-needed': 'Not needed',
}

const stateIcons: Record<DraftPlanState, string> = {
  now: '→',
  ready: '○',
  impossible: '×',
  done: '✓',
  'not-needed': '—',
}

function championName(championId: string): string {
  return championById(championId)?.name ?? championId
}

function answerReasonText(reason: DraftPlanAnswerReason, series: Series, gameIndex: number): string {
  return reason.type === 'no-picks-left'
    ? noPicksLeftMessage
    : problemText(reason, series, gameIndex)
}

export function DraftPlans() {
  const series = useSeriesStore((state) => state.series)
  const plans = usePlanStore((state) => state.plans)
  const pools = usePoolStore((state) => state.pools)
  const currentGameIndex = currentPlanGameIndex(series)
  const visibleGames = series.games.slice(0, series.bestOf)
  const [editor, setEditor] = useState<{ planId: string | null } | null>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLButtonElement | null>(null)
  const [selectedGame, setSelectedGame] = useState('current')
  const selectionIsVisible = selectedGame === 'current' ||
    visibleGames.some((_, gameIndex) => String(gameIndex) === selectedGame)
  const selectedGameValue = selectionIsVisible ? selectedGame : 'current'
  const gameIndex = selectedGameValue === 'current' ? currentGameIndex : Number(selectedGameValue)
  const checkedPlans = useMemo(
    () => checkPlansForGame(series, gameIndex, plans),
    [gameIndex, plans, series],
  )
  const editingPlan = editor?.planId ? plans.find(({ id }) => id === editor.planId) ?? null : null
  const nowAnnouncements = checkedPlans.flatMap(({ plan, check }) =>
    check.state === 'now' && check.bestAnswer
      ? [`${pools[plan.role].name}: pick ${championName(check.bestAnswer)} now.`]
      : [],
  ).join(' ')

  function openEditor(planId: string | null, opener: HTMLButtonElement) {
    openerRef.current = opener
    setEditor({ planId })
  }

  function closeEditor(deleted: boolean) {
    setEditor(null)
    requestAnimationFrame(() => (deleted ? addButtonRef.current : openerRef.current)?.focus())
  }

  return (
    <section aria-labelledby="draft-plans-title" className="draft-plans">
      <header className="draft-plans-heading">
        <h2 id="draft-plans-title">Draft plans</h2>
        <div className="draft-plans-heading-actions">
          <label className="draft-plans-game">
            <span>Check against</span>
            <select
              aria-label="Game to check plans against"
              onChange={(event) => setSelectedGame(event.target.value)}
              value={selectedGameValue}
            >
              <option value="current">Current game ({currentGameIndex + 1})</option>
              {visibleGames.map((_, visibleGameIndex) => (
                <option key={visibleGameIndex} value={visibleGameIndex}>Game {visibleGameIndex + 1}</option>
              ))}
            </select>
          </label>
          <button
            className="draft-plan-add"
            onClick={(event) => openEditor(null, event.currentTarget)}
            ref={addButtonRef}
            type="button"
          >
            Add a plan
          </button>
        </div>
      </header>

      {plans.length ? (
        <ol className="draft-plan-list">
          {checkedPlans.map(({ plan, check }) => {
            const answerPresentation = draftPlanAnswerPresentation(series, gameIndex, plan, check)
            const bestAnswer = check.bestAnswer ? championName(check.bestAnswer) : null
            return (
              <li className={`draft-plan-row is-${check.state}`} key={plan.id}>
                <div aria-label={stateLabels[check.state]} className="draft-plan-state">
                  <span aria-hidden="true" className="draft-plan-icon">{stateIcons[check.state]}</span>
                  <span>{stateLabels[check.state]}</span>
                </div>
                <div className="draft-plan-copy">
                  <div className="draft-plan-sentence-row">
                    <p>
                      If they {plan.trigger.kind} {championName(plan.trigger.champion)}, {pools[plan.role].name} picks{' '}
                      {plan.answers.map((answer, answerIndex) => (
                        <Fragment key={answer}>
                          {answerIndex === 0 ? '' : answerIndex === plan.answers.length - 1 ? ', or else ' : ', '}
                          {answerPresentation.unavailableAnswers.has(answer)
                            ? <s>{championName(answer)}</s>
                            : championName(answer)}
                        </Fragment>
                      ))}.
                    </p>
                    <button
                      aria-label={`Edit plan: if they ${plan.trigger.kind} ${championName(plan.trigger.champion)}, ${pools[plan.role].name} picks ${plan.answers.map(championName).join(', ')}`}
                      className="draft-plan-edit"
                      onClick={(event) => openEditor(plan.id, event.currentTarget)}
                      type="button"
                    >
                      Edit
                    </button>
                  </div>
                  {check.state === 'now' && bestAnswer && (
                    <strong className="draft-plan-action">Pick {bestAnswer} now</strong>
                  )}
                  {answerPresentation.completedMessage && (
                    <strong className="draft-plan-completion">{answerPresentation.completedMessage}</strong>
                  )}
                  {answerPresentation.noPicksLeft && (
                    <p className="draft-plan-reasons">{noPicksLeftMessage}</p>
                  )}
                  {answerPresentation.reasons.length > 0 && (
                    <ul className="draft-plan-reasons">
                      {answerPresentation.reasons.map(({ champion, reason }) => (
                        <li key={champion}>
                          <s>{championName(champion)}</s>: {answerReasonText(reason, series, gameIndex)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="draft-plans-empty">Prepare your answers before the draft: if they ban this, we pick that.</p>
      )}

      <p aria-atomic="true" aria-live="polite" className="visually-hidden" role="status">{nowAnnouncements}</p>
      {editor && (!editor.planId || editingPlan) && (
        <DraftPlanEditor onClose={closeEditor} plan={editingPlan} />
      )}
    </section>
  )
}