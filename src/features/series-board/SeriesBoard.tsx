import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import {
  DRAFT_ORDER,
  findConflicts,
  findProblem,
  teamOnTurn,
  turnAt,
  type BestOf,
  type FearlessMode,
  type Problem,
  type Series,
  type Team,
} from '../../rules'
import { championById, searchChampions, type Champion } from '../../data/champions'
import { useSeriesStore } from '../../store/seriesStore'

interface ActiveTurn {
  gameIndex: number
  turnIndex: number
}

const teamName = (team: Team) => (team === 'us' ? 'Us' : 'Them')

function problemText(problem: Problem, series: Series, gameIndex: number): string {
  if (problem.type === 'locked') {
    const action = problem.lock.kind === 'pick' ? 'Picked' : 'Banned'
    return `${action} by ${problem.lock.team} in game ${problem.lock.gameIndex + 1}`
  }

  const game = series.games[gameIndex]!
  const turn = turnAt(problem.turnIndex)
  const action = turn.kind === 'pick' ? 'picked' : 'banned'
  return `Already ${action} by ${teamOnTurn(game, problem.turnIndex)} in this game`
}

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
  const inputRef = useRef<HTMLInputElement>(null)
  const resultsRef = useRef<HTMLDivElement>(null)
  const results = useMemo(() => searchChampions(query), [query])
  const currentProblem = (champion: Champion) =>
    findProblem(series, active.gameIndex, active.turnIndex, champion.id)

  useEffect(() => {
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
    <div className="picker-backdrop" onMouseDown={onClose}>
      <section
        aria-label={`Choose a champion for game ${active.gameIndex + 1}`}
        aria-modal="true"
        className="champion-picker"
        onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="picker-heading">
          <div>
            <p className="eyebrow">GAME {active.gameIndex + 1} · TURN {active.turnIndex + 1}</p>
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
                onMouseEnter={() => setHighlighted(index)}
                role="option"
                tabIndex={-1}
                type="button"
              >
                <span>{champion.name}</span>
                {reason && <span className="result-reason">{reason}</span>}
              </button>
            )
          })}
          {results.length === 0 && <p className="no-results">No champions match that search.</p>}
        </div>
      </section>
    </div>
  )
}

export function SeriesBoard() {
  const series = useSeriesStore((state) => state.series)
  const setBestOf = useSeriesStore((state) => state.setBestOf)
  const setMode = useSeriesStore((state) => state.setMode)
  const setGameSides = useSeriesStore((state) => state.setGameSides)
  const placeChampionAt = useSeriesStore((state) => state.placeChampionAt)
  const clearTurnAt = useSeriesStore((state) => state.clearTurnAt)
  const [active, setActive] = useState<ActiveTurn | null>(null)
  const activeButton = useRef<HTMLButtonElement | null>(null)
  const conflicts = useMemo(() => findConflicts(series), [series])
  const conflictByTurn = useMemo(
    () => new Map(conflicts.map((conflict) => [`${conflict.gameIndex}:${conflict.turnIndex}`, conflict.problem])),
    [conflicts],
  )

  const closePicker = () => {
    setActive(null)
    requestAnimationFrame(() => activeButton.current?.focus())
  }

  const placeChampion = (champion: Champion) => {
    if (!active) return
    const result = placeChampionAt(active.gameIndex, active.turnIndex, champion.id)
    if (result.ok) closePicker()
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-block">
          <p className="eyebrow">SERIES PLANNER</p>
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

            <ol aria-label={`Game ${gameIndex + 1} draft turns`} className="draft-turns">
              {DRAFT_ORDER.map((turn, turnIndex) => {
                const team = teamOnTurn(game, turnIndex)
                const championId = game.draft[turnIndex]
                const champion = championId ? championById(championId) : undefined
                const conflict = conflictByTurn.get(`${gameIndex}:${turnIndex}`)
                const reason = conflict ? problemText(conflict, series, gameIndex) : null
                const turnLabel = `${turn.kind === 'ban' ? 'Ban' : 'Pick'} ${turnIndex + 1}, ${teamName(team)}`

                return (
                  <li className="draft-turn" key={turnIndex}>
                    <span aria-hidden="true" className={`team-marker team-${team}`}>
                      {team === 'us' ? 'U' : 'T'}
                    </span>
                    <button
                      aria-label={`${turnLabel}${champion ? `: ${champion.name}` : ': empty'}${reason ? `. Conflict: ${reason}` : ''}`}
                      className={`turn-button${champion ? ' is-filled' : ''}${reason ? ' has-conflict' : ''}`}
                      onClick={(event) => {
                        activeButton.current = event.currentTarget
                        setActive({ gameIndex, turnIndex })
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Backspace' && championId) {
                          event.preventDefault()
                          clearTurnAt(gameIndex, turnIndex)
                        }
                      }}
                      type="button"
                    >
                      <span className="turn-kind">{turn.kind}</span>
                      <span className="turn-champion">{champion?.name ?? 'Choose…'}</span>
                      {reason && <span aria-label="Conflict" className="conflict-marker">!</span>}
                    </button>
                    {reason && <p className="conflict-reason">{reason}</p>}
                  </li>
                )
              })}
            </ol>
          </article>
        ))}
      </section>

      <footer className="page-footer">
        <p><span className="team-legend">U = Us · T = Them</span><span className="legend-dot">!</span> Conflicts stay on the board. Focus a filled turn and press Backspace to clear it.</p>
        <p className="riot-notice">Fearless Draft Room is not affiliated with Riot Games. Riot Games, League of Legends, and all related properties are trademarks or registered trademarks of Riot Games, Inc.</p>
      </footer>

      {active && <ChampionPicker active={active} onClose={closePicker} onPlace={placeChampion} series={series} />}
    </div>
  )
}