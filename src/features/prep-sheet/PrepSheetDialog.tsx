import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { FearlessMode } from '../../rules'
import { usePlanStore } from '../../store/planStore'
import { usePoolStore } from '../../store/poolStore'
import { useSeriesStore } from '../../store/seriesStore'
import { currentPlanGameIndex } from '../draft-plans/draftPlanPresentation'
import { buildPrepSheetModel, roleLabel, type PrepSheetModel, type PrepSheetPlan } from './prepSheet'

const modeLabel: Record<FearlessMode, string> = {
  hard: 'Hard Fearless',
  soft: 'Soft Fearless',
  ironman: 'Ironman Fearless',
  off: 'Fearless off',
}

function LockList({ title, locks }: { title: string; locks: PrepSheetModel['locks']['us'] }) {
  return (
    <div className="prep-sheet-lock-group">
      <h4>{title}</h4>
      {locks.length ? (
        <ul>
          {locks.map((group) => (
            <li key={`${group.gameIndex}-${group.team}-${group.kind}`}>
              Game {group.gameIndex + 1}, {group.kind === 'pick' ? 'picked' : 'banned'} by {group.team}: {group.champions.join(', ')}
            </li>
          ))}
        </ul>
      ) : <p>None</p>}
    </div>
  )
}

function PlanLine({ plan }: { plan: PrepSheetPlan }) {
  return (
    <li className="prep-sheet-plan">
      {plan.state !== 'impossible' && (
        <span className={`prep-sheet-plan-state is-${plan.state}`}>{plan.state === 'now' ? 'Now' : 'Ready'}</span>
      )}
      <span><strong>{plan.trigger}</strong> — {plan.playerName}: </span>
      {plan.answers.length ? <span>{plan.answers.join(', ')}</span> : <span>No available answers</span>}
      {plan.unavailableAnswers.map(({ name, reason }) => (
        <span className="prep-sheet-gone-answer" key={`${name}-${reason}`}>; {name} — {reason}</span>
      ))}
    </li>
  )
}

function PrepSheetPage({
  model,
  contentRef,
  visiblePlanCount,
  planCount,
  nonPlanOverflow,
}: {
  model: PrepSheetModel
  contentRef: RefObject<HTMLDivElement | null>
  visiblePlanCount: number
  planCount: number
  nonPlanOverflow: boolean
}) {
  const allPlans = [
    ...model.plans.useful.map((plan) => ({ group: 'useful' as const, plan })),
    ...model.plans.impossible.map((plan) => ({ group: 'impossible' as const, plan })),
  ]
  const visiblePlans = allPlans.slice(0, visiblePlanCount)
  const visibleUseful = visiblePlans.filter(({ group }) => group === 'useful')
  const visibleImpossible = visiblePlans.filter(({ group }) => group === 'impossible')

  return (
    <article aria-label="Printable prep sheet" className="prep-sheet-page">
      <header className="prep-sheet-header">
        <h1>Game {model.gameNumber} of {model.bestOf}</h1>
        <p>{modeLabel[model.mode]} <span aria-hidden="true">·</span> Our side: {model.side} <span aria-hidden="true">·</span> {model.firstPick === 'us' ? 'We pick first' : 'They pick first'}</p>
      </header>

      <div className="prep-sheet-content" ref={contentRef}>
        {model.warning && (
          <section aria-label="Main warning" className="prep-sheet-warning">
            <strong>Warning:</strong> {model.warning}
          </section>
        )}

        <section aria-labelledby="prep-sheet-players-title" className="prep-sheet-section">
          <h2 id="prep-sheet-players-title">Players</h2>
          <div className="prep-sheet-player-list">
            {model.players.map((player) => (
              <article className="prep-sheet-player" key={player.role}>
                <h3>{player.playerName} <span>({roleLabel(player.role)})</span></h3>
                {player.poolSet ? (
                  <dl>
                    <div><dt>Comfort free</dt><dd>{player.comfort.length ? player.comfort.join(', ') : 'None'}</dd></div>
                    <div><dt>Playable free</dt><dd>{player.playable.length ? player.playable.join(', ') : 'None'}</dd></div>
                    <div><dt>Gone</dt><dd>{player.gone.length ? player.gone.map(({ name, reason }) => `${name} (${reason})`).join('; ') : 'None'}</dd></div>
                  </dl>
                ) : <p className="prep-sheet-no-pool">No pool set</p>}
              </article>
            ))}
          </div>
        </section>

        {(visibleUseful.length > 0 || visibleImpossible.length > 0 || planCount > 0) && (
          <section aria-labelledby="prep-sheet-plans-title" className="prep-sheet-section prep-sheet-plans">
            <h2 id="prep-sheet-plans-title">Draft plans</h2>
            {visibleUseful.length > 0 && <ul>{visibleUseful.map(({ plan }) => <PlanLine key={plan.id} plan={plan} />)}</ul>}
            {visibleImpossible.length > 0 && (
              <div className="prep-sheet-impossible">
                <h3>Needs a new answer</h3>
                <ul>{visibleImpossible.map(({ plan }) => <PlanLine key={plan.id} plan={plan} />)}</ul>
              </div>
            )}
            {planCount > visiblePlanCount && (
              <p className="prep-sheet-omitted">{planCount - visiblePlanCount} more {planCount - visiblePlanCount === 1 ? 'plan' : 'plans'} not shown — there was not room on this page.</p>
            )}
          </section>
        )}

        <section aria-labelledby="prep-sheet-locks-title" className="prep-sheet-section prep-sheet-locks">
          <h2 id="prep-sheet-locks-title">Champions locked before this game</h2>
          {model.locks.sameForBoth ? (
            <LockList locks={model.locks.us} title="Same for both teams" />
          ) : (
            <div className="prep-sheet-lock-columns">
              <LockList locks={model.locks.us} title="Locked for us" />
              <LockList locks={model.locks.them} title="Locked for them" />
            </div>
          )}
        </section>

        <section aria-labelledby="prep-sheet-notes-title" className="prep-sheet-notes">
          <h2 id="prep-sheet-notes-title">Notes</h2>
        </section>
      </div>

      <footer className="prep-sheet-footer">
        {nonPlanOverflow && <p className="prep-sheet-overflow-warning">Warning: non-plan content exceeds the one-page area; some details may not print.</p>}
        <p>Fearless Draft Room is not affiliated with Riot Games. Riot Games, League of Legends, and all related properties are trademarks or registered trademarks of Riot Games, Inc.</p>
      </footer>
    </article>
  )
}

export function PrepSheetDialog({ onClose }: { onClose: () => void }) {
  const series = useSeriesStore((state) => state.series)
  const pools = usePoolStore((state) => state.pools)
  const plans = usePlanStore((state) => state.plans)
  const initialGameIndex = currentPlanGameIndex(series)
  const [gameIndex, setGameIndex] = useState(initialGameIndex)
  const [visiblePlanCount, setVisiblePlanCount] = useState(0)
  const [nonPlanOverflow, setNonPlanOverflow] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const gameSelectRef = useRef<HTMLSelectElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const model = useMemo(() => buildPrepSheetModel(series, gameIndex, pools, plans), [gameIndex, plans, pools, series])
  const allPlanCount = model.plans.useful.length + model.plans.impossible.length

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
      gameSelectRef.current?.focus()
    }
  }, [])

  useEffect(() => {
    setVisiblePlanCount(allPlanCount)
    setNonPlanOverflow(false)
  }, [allPlanCount, gameIndex, model])

  useLayoutEffect(() => {
    const content = contentRef.current
    if (!content) return
    const overflow = content.scrollHeight > content.clientHeight + 1
    if (overflow && visiblePlanCount > 0) {
      setVisiblePlanCount((count) => Math.max(0, count - 1))
    } else {
      setNonPlanOverflow(overflow)
    }
  }, [model, visiblePlanCount])

  useEffect(() => {
    const page = contentRef.current
    if (!page) return
    const observer = new ResizeObserver(() => {
      setVisiblePlanCount(allPlanCount)
      setNonPlanOverflow(false)
    })
    observer.observe(page)
    return () => observer.disconnect()
  }, [allPlanCount])

  function closeDialog() {
    dialogRef.current?.close()
  }

  return (
    <dialog
      aria-labelledby="prep-sheet-dialog-title"
      className="prep-sheet-dialog"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) closeDialog()
      }}
      onClose={onClose}
      ref={dialogRef}
    >
      <header className="prep-sheet-dialog-heading">
        <h2 id="prep-sheet-dialog-title">Prep sheet preview</h2>
        <label>
          <span>Game</span>
          <select onChange={(event) => setGameIndex(Number(event.target.value))} ref={gameSelectRef} value={gameIndex}>
            {series.games.slice(0, series.bestOf).map((_, index) => <option key={index} value={index}>Game {index + 1}</option>)}
          </select>
        </label>
      </header>
      <div className="prep-sheet-preview">
        <PrepSheetPage
          contentRef={contentRef}
          model={model}
          nonPlanOverflow={nonPlanOverflow}
          planCount={allPlanCount}
          visiblePlanCount={visiblePlanCount}
        />
      </div>
      <div className="prep-sheet-dialog-actions">
        <button onClick={() => window.print()} type="button">Print or save as PDF</button>
        <button onClick={closeDialog} type="button">Close</button>
      </div>
    </dialog>
  )
}