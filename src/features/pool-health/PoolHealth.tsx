import { useEffect, useMemo, useRef, useState } from 'react'
import { championById, championImage } from '../../data/champions'
import {
  PLAYER_ROLES,
  poolHealth,
  type PoolHealthReason,
  type PlayerRole,
} from '../../rules'
import { usePoolStore } from '../../store/poolStore'
import { useSeriesStore } from '../../store/seriesStore'
import { PoolEditor } from './PoolEditor'
import { mostUrgentPoolProblem, type PoolHealthCell } from './urgency'

const roleLabels: Record<PlayerRole, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

function reasonText(reason: PoolHealthReason): string {
  const team = reason.team === 'us' ? 'Us' : 'Them'
  if (reason.kind === 'lock') {
    const action = reason.turnKind === 'pick' ? 'Picked' : 'Banned'
    return `Locked: ${action} by ${team} in game ${reason.gameIndex + 1}`
  }
  if (reason.kind === 'ban') return `Banned by ${team} in this game`
  return `Picked by ${team} in this game`
}

function PoolChampion({ championId }: { championId: string }) {
  const [failed, setFailed] = useState(false)
  const champion = championById(championId)
  const name = champion?.name ?? championId

  return (
    <span className="pool-champion">
      {!failed && <img alt="" onError={() => setFailed(true)} src={championImage(championId)} />}
      {failed && <span aria-hidden="true" className="pool-champion-fallback">{name}</span>}
      <span>{name}</span>
    </span>
  )
}

const cellKey = ({ role, gameIndex }: Pick<PoolHealthCell, 'role' | 'gameIndex'>) => `${role}:${gameIndex}`

export function PoolHealth() {
  const series = useSeriesStore((state) => state.series)
  const pools = usePoolStore((state) => state.pools)
  const [selected, setSelected] = useState<PoolHealthCell | null>(null)
  const [editing, setEditing] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const cellButtons = useRef(new Map<string, HTMLButtonElement>())
  const visibleGames = series.games.slice(0, series.bestOf)
  const cells = useMemo(
    () => PLAYER_ROLES.flatMap((role) => series.games.slice(0, series.bestOf).map((_, gameIndex) => ({
      role,
      playerName: pools[role].name,
      gameIndex,
      result: poolHealth(series, gameIndex, pools[role]),
    }))),
    [pools, series],
  )
  const urgent = mostUrgentPoolProblem(cells)

  useEffect(() => {
    const dialog = dialogRef.current
    if (selected && dialog && !dialog.open) {
      dialog.showModal()
      closeButtonRef.current?.focus()
    }
  }, [selected])

  function handleDialogClose() {
    const key = selected && cellKey(selected)
    setSelected(null)
    if (key) requestAnimationFrame(() => cellButtons.current.get(key)?.focus())
  }

  function closeEditor() {
    setEditing(false)
    requestAnimationFrame(() => editButtonRef.current?.focus())
  }

  const urgencyText = urgent
    ? urgent.state === 'low'
      ? `${urgent.playerName} is down to one comfort champion in game ${urgent.gameIndex + 1}: ${urgent.remainingComfortChampion ?? 'unknown champion'}.`
      : `${urgent.playerName} is out of comfort champions in game ${urgent.gameIndex + 1}.`
    : 'No player is low or out of comfort champions in the visible games.'

  return (
    <section aria-labelledby="pool-health-title" className="pool-health">
      <div className="pool-health-heading">
        <div>
          <h2 id="pool-health-title">Pool health</h2>
          <p aria-live="polite" className="pool-health-alert" role="status">{urgencyText}</p>
        </div>
        <button
          aria-label="Edit pools"
          className="edit-pools-button"
          onClick={() => setEditing(true)}
          ref={editButtonRef}
          type="button"
        >
          Edit pools
        </button>
      </div>

      <div className="pool-health-table-wrap">
        <table className="pool-health-table">
          <thead>
            <tr>
              <th scope="col">Player</th>
              {visibleGames.map((_, gameIndex) => <th key={gameIndex} scope="col">Game {gameIndex + 1}</th>)}
            </tr>
          </thead>
          <tbody>
            {PLAYER_ROLES.map((role) => (
              <tr key={role}>
                <th scope="row">
                  <span className="pool-player-role">{roleLabels[role]}</span>
                  {pools[role].name !== roleLabels[role] && <span className="pool-player-name">{pools[role].name}</span>}
                </th>
                {visibleGames.map((_, gameIndex) => {
                  const cell = cells.find((candidate) => candidate.role === role && candidate.gameIndex === gameIndex)!
                  const { counts, state } = cell.result
                  return (
                    <td key={gameIndex}>
                      <button
                        aria-label={`${pools[role].name}, game ${gameIndex + 1}: ${counts.comfort} comfort, ${counts.playable} playable, ${state}. View champion details.`}
                        className={`pool-health-cell is-${state.replace(' ', '-')}`}
                        onClick={() => setSelected(cell)}
                        ref={(element) => {
                          const key = cellKey(cell)
                          if (element) cellButtons.current.set(key, element)
                          else cellButtons.current.delete(key)
                        }}
                        type="button"
                      >
                        <span className="pool-counts">{counts.comfort} comfort · {counts.playable} playable</span>
                        <strong className="pool-state">{state}</strong>
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dialog
        aria-labelledby="pool-details-title"
        className="pool-details"
        onClose={handleDialogClose}
        ref={dialogRef}
      >
        {selected && (
          <>
            <header className="pool-details-heading">
              <div>
                <p>Game {selected.gameIndex + 1} · {selected.result.state}</p>
                <h2 id="pool-details-title">{selected.playerName} pool</h2>
                <span>{selected.result.counts.comfort} comfort · {selected.result.counts.playable} playable available</span>
              </div>
              <button
                aria-label="Close pool details"
                className="pool-dialog-close"
                onClick={() => dialogRef.current?.close()}
                ref={closeButtonRef}
                type="button"
              >
                ×
              </button>
            </header>
            <div className="pool-details-lists">
              <section aria-labelledby="available-pool-title">
                <h3 id="available-pool-title">Available</h3>
                {selected.result.available.length
                  ? <ul>{selected.result.available.map((entry) => (
                    <li key={entry.champion}>
                      <PoolChampion championId={entry.champion} />
                      <span className="pool-level">{entry.level}</span>
                    </li>
                  ))}</ul>
                  : <p className="pool-empty-list">No champions available.</p>}
              </section>
              <section aria-labelledby="unavailable-pool-title">
                <h3 id="unavailable-pool-title">Unavailable</h3>
                {selected.result.unavailable.length
                  ? <ul>{selected.result.unavailable.map((entry) => (
                    <li key={entry.champion}>
                      <PoolChampion championId={entry.champion} />
                      <span className="pool-level">{entry.level}</span>
                      <span className="pool-reason">{reasonText(entry.reason)}</span>
                    </li>
                  ))}</ul>
                  : <p className="pool-empty-list">No champions unavailable.</p>}
              </section>
            </div>
          </>
        )}
      </dialog>
      {editing && <PoolEditor onClose={closeEditor} />}
    </section>
  )
}