import { useEffect, useRef, useState } from 'react'
import { championById, championImage } from '../../data/champions'
import { ChampionSearch } from '../../components/ChampionSearch'
import type { ConfirmationRequest } from '../../components/ConfirmationDialog'
import { Cloud9LoadButton } from './Cloud9LoadButton'
import { PLAYER_ROLES, type PlayerRole, type PoolLevel } from '../../rules'
import { usePoolStore } from '../../store/poolStore'

const roleLabels: Record<PlayerRole, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

function ChampionImage({ championId, name }: { championId: string; name: string }) {
  const [failed, setFailed] = useState(false)

  return (
    <span className="pool-editor-portrait">
      {!failed && <img alt="" onError={() => setFailed(true)} src={championImage(championId)} />}
      {failed && <span aria-hidden="true">{name}</span>}
    </span>
  )
}

export function PoolEditor({ onClose, onRequestConfirmation }: {
  onClose: () => void
  onRequestConfirmation: (request: ConfirmationRequest) => void
}) {
  const [role, setRole] = useState<PlayerRole>('top')
  const [level, setLevel] = useState<PoolLevel>('comfort')
  const pools = usePoolStore((state) => state.pools)
  const renamePlayer = usePoolStore((state) => state.renamePlayer)
  const setChampion = usePoolStore((state) => state.setChampion)
  const removeChampion = usePoolStore((state) => state.removeChampion)
  const player = pools[role]
  const dialogRef = useRef<HTMLDialogElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const removeButtonsRef = useRef(new Map<string, HTMLButtonElement>())

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    searchRef.current?.focus({ preventScroll: true })
  }, [])

  function addChampion(champion: { id: string }) {
    setChampion(role, champion.id, level)
    searchRef.current?.focus()
  }

  function closeDialog() {
    dialogRef.current?.close()
  }

  function removePoolChampion(championId: string) {
    const index = player.champions.findIndex((entry) => entry.champion === championId)
    const nextChampion = player.champions[index + 1]?.champion ?? player.champions[index - 1]?.champion
    removeChampion(role, championId)
    requestAnimationFrame(() => {
      const nextButton = nextChampion ? removeButtonsRef.current.get(nextChampion) : undefined
      ;(nextButton ?? searchRef.current)?.focus()
    })
  }

  function handleClose() {
    onClose()
  }

  return (
    <dialog
      aria-labelledby="pool-editor-title"
      className="pool-editor"
      onCancel={(event) => {
        event.preventDefault()
        closeDialog()
      }}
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
      onClose={handleClose}
      ref={dialogRef}
    >
      <header className="pool-editor-heading">
        <div>
          <p>Saved separately from the current series</p>
          <h2 id="pool-editor-title">Edit pools</h2>
        </div>
        <button aria-label="Close pool editor" className="pool-dialog-close" onClick={closeDialog} type="button">
          ×
        </button>
      </header>

      <nav aria-label="Player pools" className="pool-editor-roles">
        {PLAYER_ROLES.map((playerRole) => (
          <button
            aria-pressed={role === playerRole}
            className={role === playerRole ? 'is-selected' : ''}
            key={playerRole}
            onClick={() => setRole(playerRole)}
            type="button"
          >
            {roleLabels[playerRole]}
          </button>
        ))}
      </nav>

      <div className="pool-editor-content">
        <Cloud9LoadButton onRequestConfirmation={onRequestConfirmation} />
        <label className="pool-editor-name" htmlFor="pool-player-name">
          <span>{roleLabels[role]} player name</span>
          <input
            autoComplete="off"
            id="pool-player-name"
            onChange={(event) => renamePlayer(role, event.target.value)}
            value={player.name}
          />
        </label>

        <section aria-labelledby="saved-champions-title" className="pool-editor-saved">
          <h3 id="saved-champions-title">Champions in {player.name}’s pool</h3>
          {player.champions.length
            ? <ul>{player.champions.map((entry) => {
              const championName = championById(entry.champion)?.name ?? entry.champion
              return (
                <li key={entry.champion}>
                  <ChampionImage championId={entry.champion} name={championName} />
                  <span className="pool-editor-champion-name">{championName}</span>
                  <label className="pool-editor-level">
                    <span className="visually-hidden">Level for {championName}</span>
                    <select
                      aria-label={`Level for ${championName}`}
                      onChange={(event) => setChampion(role, entry.champion, event.target.value as PoolLevel)}
                      value={entry.level}
                    >
                      <option value="comfort">Comfort</option>
                      <option value="playable">Playable</option>
                    </select>
                  </label>
                  <button
                    aria-label={`Remove ${championName} from ${player.name}’s pool`}
                    className="pool-remove-champion"
                    onClick={() => removePoolChampion(entry.champion)}
                    ref={(element) => {
                      if (element) removeButtonsRef.current.set(entry.champion, element)
                      else removeButtonsRef.current.delete(entry.champion)
                    }}
                    type="button"
                  >
                    Remove
                  </button>
                </li>
              )
            })}</ul>
            : <p className="pool-empty-list">No champions in this pool yet.</p>}
        </section>

        <section aria-labelledby="add-champion-title" className="pool-editor-add">
          <h3 id="add-champion-title">Add or update a champion</h3>
          <label className="pool-editor-level-select" htmlFor="pool-add-level">
            <span>Add as</span>
            <select id="pool-add-level" onChange={(event) => setLevel(event.target.value as PoolLevel)} value={level}>
              <option value="comfort">Comfort</option>
              <option value="playable">Playable</option>
            </select>
          </label>
          <ChampionSearch
            hint="↑ ↓ to browse · Enter to add or update · Esc to close"
            id="pool-champion-search"
            inputRef={searchRef}
            label="Champion search"
            onSelect={addChampion}
            resultsClassName="pool-editor-results"
            resultMeta={(champion) => {
              const inPool = player.champions.some((entry) => entry.champion === champion.id)
              return <span className="pool-search-level">{inPool ? `In pool · update to ${level}` : level}</span>
            }}
          />
        </section>
      </div>
    </dialog>
  )
}