import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import {
  DRAFT_ORDER,
  findConflicts,
  findProblem,
  teamOnTurn,
  type BestOf,
  type FearlessMode,
  type Series,
  type Team,
} from '../../rules'
import { championById, championImage, searchChampions, type Champion } from '../../data/champions'
import { ConfirmationDialog, type ConfirmationRequest } from '../../components/ConfirmationDialog'
import { useSeriesStore } from '../../store/seriesStore'
import { DraftPlans } from '../draft-plans/DraftPlans'
import { problemText } from '../problemText'
import { PoolHealth } from '../pool-health/PoolHealth'
import { PrepSheetDialog } from '../prep-sheet/PrepSheetDialog'
import { resetDraftsIfConfirmed } from './seriesWorkflow'
import { currentPlanGameIndex } from '../draft-plans/draftPlanPresentation'
import { AiHelperDialog } from '../ai-helper/AiHelperDialog'
import { ScoutOpponentDialog } from '../scouting/ScoutOpponentDialog'

interface ActiveTurn {
  gameIndex: number
  turnIndex: number
}

const teamName = (team: Team) => (team === 'us' ? 'Us' : 'Them')

function TeamSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: Team
  onChange: (team: Team) => void
}) {
  return (
    <label className="game-setting">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as Team)}>
        <option value="us">Us</option>
        <option value="them">Them</option>
      </select>
    </label>
  )
}

function ChampionPortrait({ champion, compact = false }: { champion: Champion; compact?: boolean }) {
  const [failed, setFailed] = useState(false)

  return (
    <>
      <span className={`champion-portrait${compact ? ' is-compact' : ''}`}>
        <img alt="" onError={() => setFailed(true)} src={championImage(champion.id)} />
      </span>
      {failed && compact && <span className="portrait-fallback">{champion.name}</span>}
    </>
  )
}

function ChampionPicker({
  active,
  series,
  onPlace,
  onClose,
}: {
  active: ActiveTurn
  series: Series
  onPlace: (champion: Champion) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const results = useMemo(() => searchChampions(query), [query])
  const currentProblem = (champion: Champion) =>
    findProblem(series, active.gameIndex, active.turnIndex, champion.id)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    setHighlighted(0)
  }, [query])

  useEffect(() => {
    resultsRef.current?.children[highlighted]?.scrollIntoView({ block: 'nearest' })
  }, [highlighted, results])

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((index) => (results.length ? (index + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((index) => (results.length ? (index - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const champion = results[highlighted]
      if (champion && !currentProblem(champion)) onPlace(champion)
    }
  }

  return (
    <dialog
      aria-label={`Choose a champion for game ${active.gameIndex + 1}`}
      className="champion-picker"
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) onClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      ref={dialogRef}
    >
      <div className="picker-heading">
        <div>
          <p>Game {active.gameIndex + 1} · Turn {active.turnIndex + 1}</p>
          <h2>Choose a champion</h2>
        </div>
        <button aria-label="Close champion search" className="close-picker" onClick={onClose} type="button">
          ×
        </button>
      </div>
      <label className="search-label" htmlFor="champion-search">Champion search</label>
      <input
        aria-activedescendant={results[highlighted] ? `champion-option-${results[highlighted].id}` : undefined}
        aria-controls="champion-results"
        aria-expanded="true"
        aria-haspopup="listbox"
        autoComplete="off"
        id="champion-search"
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Type a champion name…"
        ref={inputRef}
        role="combobox"
        value={query}
      />
      <div className="result-hint">↑ ↓ to browse · Enter to place · Esc to close</div>
      <div aria-label="Champions" className="champion-results" id="champion-results" ref={resultsRef} role="listbox">
        {results.map((champion, index) => {
          const problem = currentProblem(champion)
          const reason = problem ? problemText(problem, series, active.gameIndex) : null
          return (
            <button
              aria-disabled={Boolean(problem)}
              aria-selected={highlighted === index}
              className={`champion-result${problem ? ' is-unavailable' : ''}${highlighted === index ? ' is-highlighted' : ''}`}
              id={`champion-option-${champion.id}`}
              key={champion.id}
              onClick={() => !problem && onPlace(champion)}
              onMouseMove={() => setHighlighted(index)}
              role="option"
              tabIndex={-1}
              type="button"
            >
              <span className="champion-result-main">
                <ChampionPortrait champion={champion} />
                <span>{champion.name}</span>
              </span>
              {reason && <span className="result-reason">{reason}</span>}
            </button>
          )
        })}
        {results.length === 0 && <p className="no-results">No champions match that search.</p>}
      </div>
    </dialog>
  )
}

export function SeriesBoard() {
  const series = useSeriesStore((state) => state.series)
  const setBestOf = useSeriesStore((state) => state.setBestOf)
  const setMode = useSeriesStore((state) => state.setMode)
  const resetDrafts = useSeriesStore((state) => state.resetDrafts)
  const setGameSides = useSeriesStore((state) => state.setGameSides)
  const placeChampionAt = useSeriesStore((state) => state.placeChampionAt)
  const clearTurnAt = useSeriesStore((state) => state.clearTurnAt)
  const [active, setActive] = useState<ActiveTurn | null>(null)
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null)
  const [prepSheetOpen, setPrepSheetOpen] = useState(false)
  const [aiHelperOpen, setAiHelperOpen] = useState(false)
  const [scoutOpen, setScoutOpen] = useState(false)
  const aiHelperButton = useRef<HTMLButtonElement>(null)
  const scoutButton = useRef<HTMLButtonElement>(null)
  const prepSheetButton = useRef<HTMLButtonElement>(null)
  const turnButtons = useRef(new Map<string, HTMLButtonElement>())
  const conflicts = useMemo(() => findConflicts(series), [series])
  const conflictByTurn = useMemo(
    () => new Map(conflicts.map((conflict) => [`${conflict.gameIndex}:${conflict.turnIndex}`, conflict.problem])),
    [conflicts],
  )

  const closePicker = (focusTarget: ActiveTurn | null = active) => {
    setActive(null)
    requestAnimationFrame(() => {
      const target = focusTarget && turnButtons.current.get(`${focusTarget.gameIndex}:${focusTarget.turnIndex}`)
      const originalTurn = active && turnButtons.current.get(`${active.gameIndex}:${active.turnIndex}`)
      ;(target ?? originalTurn)?.focus()
    })
  }

  const placeChampion = (champion: Champion) => {
    if (!active) return
    const result = placeChampionAt(active.gameIndex, active.turnIndex, champion.id)
    if (result.ok) {
      const draft = result.series.games[active.gameIndex]!.draft
      let nextEmptyTurn = active.turnIndex
      for (let offset = 1; offset <= DRAFT_ORDER.length; offset += 1) {
        const candidate = (active.turnIndex + offset) % DRAFT_ORDER.length
        if (draft[candidate] === null) {
          nextEmptyTurn = candidate
          break
        }
      }
      closePicker({ gameIndex: active.gameIndex, turnIndex: nextEmptyTurn })
    }
  }

  const focusTurn = (gameIndex: number, turnIndex: number) => {
    turnButtons.current.get(`${gameIndex}:${turnIndex}`)?.focus()
  }

  const renderTurn = (gameIndex: number, turnIndex: number, compact: boolean) => {
    const game = series.games[gameIndex]!
    const turn = DRAFT_ORDER[turnIndex]!
    const team = teamOnTurn(game, turnIndex)
    const championId = game.draft[turnIndex]
    const champion = championId ? championById(championId) : undefined
    const conflict = conflictByTurn.get(`${gameIndex}:${turnIndex}`)
    const reason = conflict ? problemText(conflict, series, gameIndex) : null
    const turnLabel = `${turn.kind === 'ban' ? 'Ban' : 'Pick'} ${turnIndex + 1}, ${teamName(team)}`
    const portrait = champion && <ChampionPortrait champion={champion} compact={compact} key={championId} />

    return (
      <li className="draft-turn" key={turnIndex}>
        <button
          aria-label={`${turnLabel}${champion ? `: ${champion.name}` : ': empty'}${reason ? `. Conflict: ${reason}` : ''}`}
          className={`turn-button${compact ? ' is-ban' : ' is-pick'}${champion ? ' is-filled' : ''}${reason ? ' has-conflict' : ''}`}
          onClick={() => setActive({ gameIndex, turnIndex })}
          onKeyDown={(event) => {
            if (event.key === 'Backspace' && championId) {
              event.preventDefault()
              clearTurnAt(gameIndex, turnIndex)
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault()
              const nextTurn = Math.max(0, Math.min(DRAFT_ORDER.length - 1, turnIndex + (event.key === 'ArrowUp' ? -1 : 1)))
              focusTurn(gameIndex, nextTurn)
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
              event.preventDefault()
              const nextGame = gameIndex + (event.key === 'ArrowLeft' ? -1 : 1)
              if (nextGame >= 0 && nextGame < series.bestOf) focusTurn(nextGame, turnIndex)
            }
          }}
          ref={(element) => {
            const key = `${gameIndex}:${turnIndex}`
            if (element) turnButtons.current.set(key, element)
            else turnButtons.current.delete(key)
          }}
          title={reason ?? undefined}
          type="button"
        >
          {!(compact && champion) && <span className="turn-number">{turnIndex + 1}</span>}
          {portrait}
          {!compact && champion && <span className="turn-champion">{champion.name}</span>}
          {compact && champion && <span className="ban-name-tooltip">{champion.name}</span>}
          {reason && <span aria-hidden="true" className="conflict-marker">!</span>}
        </button>
        {reason && <span aria-hidden="true" className="conflict-reason">{reason}</span>}
      </li>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <h1>Fearless Draft Room</h1>
          <p className="subtitle">Plan every game. Keep every pick in view.</p>
        </div>
        <div className="series-settings" aria-label="Series settings">
          <label className="setting-control">
            <span>Series length</span>
            <select
              aria-label="Series length"
              onChange={(event) => setBestOf(Number(event.target.value) as BestOf)}
              value={series.bestOf}
            >
              <option value={3}>Best of 3</option>
              <option value={5}>Best of 5</option>
            </select>
          </label>
          <label className="setting-control">
            <span>Fearless mode</span>
            <select
              aria-label="Fearless mode"
              onChange={(event) => setMode(event.target.value as FearlessMode)}
              value={series.mode}
            >
              <option value="hard">Hard · all picks lock</option>
              <option value="soft">Soft · own picks lock</option>
              <option value="ironman">Ironman · picks &amp; bans lock</option>
              <option value="off">Off · no carry-over</option>
            </select>
          </label>
          <button
            className="new-series-button"
            onClick={(event) => setConfirmation({
              title: 'Start a new series?',
              message: 'This clears all draft entries, including hidden games. Pools, plans and series settings will be kept.',
              confirmLabel: 'Start a new series',
              opener: event.currentTarget,
              onConfirm: () => resetDraftsIfConfirmed(() => true, resetDrafts),
            })}
            type="button"
          >
            New series
          </button>
          <button
            className="scout-open-button"
            onClick={() => setScoutOpen(true)}
            ref={scoutButton}
            type="button"
          >
            Scout opponent
          </button>
          <button
            className="ai-helper-open-button"
            onClick={() => setAiHelperOpen(true)}
            ref={aiHelperButton}
            type="button"
          >
            Ask the AI
          </button>
          <button
            className="prep-sheet-open-button"
            onClick={() => setPrepSheetOpen(true)}
            ref={prepSheetButton}
            type="button"
          >
            Prep sheet
          </button>
        </div>
      </header>

      <section
        aria-label="Series draft board"
        className="series-board"
        style={{ '--game-count': series.bestOf } as CSSProperties}
      >
        {series.games.slice(0, series.bestOf).map((game, gameIndex) => (
          <article className="game-column" key={gameIndex}>
            <header className="game-header">
              <div className="game-title-row">
                <h2>Game {gameIndex + 1}</h2>
                <span className="game-count">{game.draft.filter(Boolean).length}/20</span>
              </div>
              <div className="game-settings">
                <TeamSelect
                  label="Blue side"
                  onChange={(team) => setGameSides(gameIndex, team, game.firstPick)}
                  value={game.blueSide}
                />
                <TeamSelect
                  label="First pick"
                  onChange={(team) => setGameSides(gameIndex, game.blueSide, team)}
                  value={game.firstPick}
                />
              </div>
            </header>

            <div className="team-groups">
              {(['us', 'them'] as const).map((team) => {
                const teamTurns = DRAFT_ORDER.flatMap((turn, turnIndex) =>
                  teamOnTurn(game, turnIndex) === team ? [{ turn, turnIndex }] : [],
                )
                const bans = teamTurns.filter(({ turn }) => turn.kind === 'ban')
                const picks = teamTurns.filter(({ turn }) => turn.kind === 'pick')

                return (
                  <section aria-label={`${teamName(team)} draft`} className={`team-draft team-${team}`} key={team}>
                    <h3>{teamName(team)}</h3>
                    <div className="turn-group">
                      <h4>Bans</h4>
                      <ol className="ban-turns">
                        {bans.map(({ turnIndex }) => renderTurn(gameIndex, turnIndex, true))}
                      </ol>
                    </div>
                    <div className="turn-group">
                      <h4>Picks</h4>
                      <ol className="pick-turns">
                        {picks.map(({ turnIndex }) => renderTurn(gameIndex, turnIndex, false))}
                      </ol>
                    </div>
                  </section>
                )
              })}
            </div>
          </article>
        ))}
      </section>

      <div className="planning-panels">
        <PoolHealth onRequestConfirmation={(request) => setConfirmation(request)} />
        <DraftPlans />
      </div>

      <footer className="page-footer">
        <p><span className="legend-dot">!</span> Conflicts stay on the board. Focus a filled turn and press Backspace to clear it.</p>
        <p className="riot-notice">Fearless Draft Room is not affiliated with Riot Games. Riot Games, League of Legends, and all related properties are trademarks or registered trademarks of Riot Games, Inc.</p>
      </footer>

      {active && <ChampionPicker active={active} onClose={closePicker} onPlace={placeChampion} series={series} />}
      <ConfirmationDialog onClose={() => setConfirmation(null)} request={confirmation} />
      <ScoutOpponentDialog
        onClose={() => {
          setScoutOpen(false)
          requestAnimationFrame(() => scoutButton.current?.focus())
        }}
        open={scoutOpen}
      />
      {aiHelperOpen && (
        <AiHelperDialog
          initialGameIndex={currentPlanGameIndex(series)}
          onClose={() => {
            setAiHelperOpen(false)
            requestAnimationFrame(() => aiHelperButton.current?.focus())
          }}
        />
      )}
      {prepSheetOpen && (
        <PrepSheetDialog
          onClose={() => {
            setPrepSheetOpen(false)
            requestAnimationFrame(() => prepSheetButton.current?.focus())
          }}
        />
      )}
    </div>
  )
}