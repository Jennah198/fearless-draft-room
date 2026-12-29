import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import { championImage, searchChampions, type Champion } from '../data/champions'
import type { ChampionId } from '../rules'

function ChampionPortrait({ champion }: { champion: Champion }) {
  const [failed, setFailed] = useState(false)

  return (
    <span className="pool-editor-portrait">
      {!failed && <img alt="" onError={() => setFailed(true)} src={championImage(champion.id)} />}
      {failed && <span aria-hidden="true">{champion.name}</span>}
    </span>
  )
}

export function ChampionSearch({
  id,
  label,
  hint,
  onSelect,
  inputRef,
  focusAfterSelect,
  placeholder = 'Type a champion name…',
  excludedChampions = [],
  resultMeta,
  resultsClassName = '',
  disabled = false,
  hideResultsWhenEmpty = false,
  noResultsMessage,
}: {
  id: string
  label: string
  hint: string
  onSelect: (champion: Champion) => void
  inputRef?: RefObject<HTMLInputElement | null>
  focusAfterSelect?: () => void
  placeholder?: string
  excludedChampions?: readonly ChampionId[]
  resultMeta?: (champion: Champion) => ReactNode
  resultsClassName?: string
  disabled?: boolean
  hideResultsWhenEmpty?: boolean
  noResultsMessage?: (matchingChampions: readonly Champion[]) => ReactNode
}) {
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const resultsRef = useRef<HTMLDivElement>(null)
  const resultId = `${id}-results`
  const matchingChampions = useMemo(() => searchChampions(query), [query])
  const results = useMemo(() => {
    const excluded = new Set(excludedChampions)
    return matchingChampions.filter((champion) => !excluded.has(champion.id))
  }, [excludedChampions, matchingChampions])
  const showResults = !hideResultsWhenEmpty || query.trim().length > 0
  const visibleResults = showResults ? results : []
  const emptyResultsMessage = noResultsMessage?.(matchingChampions)

  useEffect(() => {
    setHighlighted(0)
  }, [query])

  useEffect(() => {
    resultsRef.current?.children[highlighted]?.scrollIntoView({ block: 'nearest' })
  }, [highlighted, visibleResults])

  function chooseChampion(champion: Champion) {
    onSelect(champion)
    setQuery('')
    setHighlighted(0)
    if (focusAfterSelect) focusAfterSelect()
    else inputRef?.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((index) => (visibleResults.length ? (index + 1) % visibleResults.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((index) => (visibleResults.length ? (index - 1 + visibleResults.length) % visibleResults.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const champion = visibleResults[highlighted]
      if (champion) chooseChampion(champion)
    }
  }

  return (
    <div className="champion-search">
      <label className="search-label" htmlFor={id}>{label}</label>
      <input
        aria-activedescendant={visibleResults[highlighted] ? `${id}-option-${visibleResults[highlighted].id}` : undefined}
        aria-controls={resultId}
        aria-expanded={showResults}
        aria-haspopup="listbox"
        autoComplete="off"
        disabled={disabled}
        id={id}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        ref={inputRef}
        role="combobox"
        value={query}
      />
      <div className="result-hint">{hint}</div>
      <div
        aria-label="Champions"
        className={`champion-results${resultsClassName ? ` ${resultsClassName}` : ''}`}
        hidden={!showResults}
        id={resultId}
        ref={resultsRef}
        role="listbox"
      >
        {visibleResults.map((champion, index) => (
          <button
            aria-selected={highlighted === index}
            className={`champion-result${highlighted === index ? ' is-highlighted' : ''}`}
            disabled={disabled}
            id={`${id}-option-${champion.id}`}
            key={champion.id}
            onClick={() => chooseChampion(champion)}
            onMouseMove={() => setHighlighted(index)}
            role="option"
            tabIndex={-1}
            type="button"
          >
            <span className="champion-result-main">
              <ChampionPortrait champion={champion} />
              <span>{champion.name}</span>
            </span>
            {resultMeta?.(champion)}
          </button>
        ))}
        {showResults && visibleResults.length === 0 && (
          <p className="no-results">{emptyResultsMessage ?? 'No champions match that search.'}</p>
        )}
      </div>
    </div>
  )
}