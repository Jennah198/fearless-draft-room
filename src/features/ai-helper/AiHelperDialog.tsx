import { useEffect, useMemo, useRef, useState } from 'react'
import { championById, championImage } from '../../data/champions'
import type { PlayerRole } from '../../rules'
import { usePoolStore } from '../../store/poolStore'
import { useSeriesStore } from '../../store/seriesStore'
import {
  cachedSuggestions,
  checkedLine,
  readinessMessage,
  rememberSuggestions,
  requestSuggestions,
  savedSuggestionsForFacts,
  serializeFacts,
  suggestionErrorText,
  type Suggestion,
  type SuggestionError,
} from './aiHelper'
import { draftFacts } from './draftFacts'

const roleLabel: Record<PlayerRole, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

export function AiHelperDialog({ initialGameIndex, onClose }: { initialGameIndex: number; onClose: () => void }) {
  const series = useSeriesStore((state) => state.series)
  const pools = usePoolStore((state) => state.pools)
  const [gameIndex, setGameIndex] = useState(initialGameIndex)
  const [answer, setAnswer] = useState<{ key: string; suggestions: Suggestion[] } | null>(null)
  const [error, setError] = useState<{ key: string; code: SuggestionError } | null>(null)
  const [waitingForKey, setWaitingForKey] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const gameSelectRef = useRef<HTMLSelectElement>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const requestId = useRef(0)
  const facts = useMemo(() => draftFacts(series, gameIndex, pools), [gameIndex, pools, series])
  const factsKey = serializeFacts(facts)
  const factsKeyRef = useRef(factsKey)
  factsKeyRef.current = factsKey
  const readyMessage = readinessMessage(facts)
  const currentError = error?.key === factsKey ? error.code : null
  const savedAnswer = currentError ? savedSuggestionsForFacts(facts) : null
  const suggestions = savedAnswer?.suggestions
    ?? (answer?.key === factsKey ? answer.suggestions : cachedSuggestions(facts) ?? [])
  const isWaiting = waitingForKey === factsKey

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) {
      dialog.showModal()
      gameSelectRef.current?.focus()
    }
  }, [])

  useEffect(() => {
    setWaitingForKey(null)
    setError(null)
    return () => {
      requestId.current += 1
      controllerRef.current?.abort()
      controllerRef.current = null
    }
  }, [factsKey])

  function changeGame(nextGameIndex: number) {
    requestId.current += 1
    controllerRef.current?.abort()
    controllerRef.current = null
    setWaitingForKey(null)
    setGameIndex(nextGameIndex)
  }

  async function getSuggestions() {
    if (readyMessage || isWaiting) return
    const key = factsKey
    const thisRequest = ++requestId.current
    const controller = new AbortController()
    controllerRef.current = controller
    setWaitingForKey(key)
    setError(null)

    const result = await requestSuggestions(facts, fetch, { signal: controller.signal })
    if (thisRequest !== requestId.current || !dialogRef.current?.open || factsKeyRef.current !== key) return

    controllerRef.current = null
    setWaitingForKey(null)
    if (result.ok) {
      rememberSuggestions(facts, result.suggestions)
      setAnswer({ key, suggestions: result.suggestions })
      setError(null)
    } else if (result.error !== 'cancelled') {
      setError({ key, code: result.error })
    }
  }

  function closeDialog() {
    dialogRef.current?.close()
  }

  function handleClose() {
    requestId.current += 1
    controllerRef.current?.abort()
    controllerRef.current = null
    onClose()
  }

  return (
    <dialog
      aria-labelledby="ai-helper-title"
      className="ai-helper-dialog"
      onClose={handleClose}
      ref={dialogRef}
    >
      <header className="ai-helper-heading">
        <h2 id="ai-helper-title">AI draft suggestions</h2>
        <label>
          <span>Game</span>
          <select
            onChange={(event) => changeGame(Number(event.target.value))}
            ref={gameSelectRef}
            value={gameIndex}
          >
            {series.games.slice(0, series.bestOf).map((_, index) => (
              <option key={index} value={index}>Game {index + 1}</option>
            ))}
          </select>
        </label>
      </header>

      <p className="ai-helper-disclaimer">AI suggestions can be wrong. You decide.</p>
      <p className="ai-helper-privacy">Sends champions and roles to Groq, never player names.</p>

      {readyMessage && <p className="ai-helper-status" role="status">{readyMessage}</p>}
      {isWaiting && <p className="ai-helper-status" role="status">Getting suggestions. Please wait.</p>}
      {currentError && <p className="ai-helper-error" role="alert">{suggestionErrorText(currentError)}</p>}
      {savedAnswer && <h3 className="ai-helper-saved-title">Saved answer from {savedAnswer.date}, not a new one</h3>}

      <section
        aria-busy={isWaiting}
        aria-label="Suggestions"
        aria-live="polite"
        className="ai-helper-suggestions"
      >
        {suggestions.map((item, index) => {
          const champion = championById(item.play)
          const savedChampion = item.save ? championById(item.save) : undefined
          const playerName = pools[item.role].name
          return (
            <article className="ai-helper-suggestion" key={`${item.role}:${item.play}:${index}`}>
              <span className="ai-helper-portrait">
                <img alt="" onError={(event) => { event.currentTarget.hidden = true }} src={championImage(item.play)} />
              </span>
              <div className="ai-helper-suggestion-copy">
                <h3>Play {champion?.name ?? 'champion unavailable'} now</h3>
                <p className="ai-helper-player">{playerName} · {roleLabel[item.role]}</p>
                {item.save && (
                  <p className="ai-helper-save">
                    <span className="ai-helper-save-portrait">
                      <img alt="" onError={(event) => { event.currentTarget.hidden = true }} src={championImage(item.save)} />
                    </span>
                    Save {savedChampion?.name ?? 'champion'} for later
                  </p>
                )}
                {item.reason && <p className="ai-helper-reason">{item.reason}</p>}
                <p className="ai-helper-checked">{checkedLine(item.role, playerName, facts)}</p>
              </div>
            </article>
          )
        })}
      </section>

      <footer className="ai-helper-actions">
        <button aria-disabled={isWaiting || Boolean(readyMessage)} onClick={getSuggestions} type="button">
          {isWaiting ? 'Getting suggestions…' : suggestions.length ? 'Ask again' : 'Get suggestions'}
        </button>
        <button onClick={closeDialog} type="button">Close</button>
      </footer>
    </dialog>
  )
}