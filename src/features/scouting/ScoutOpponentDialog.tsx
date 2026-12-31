import { useEffect, useMemo, useRef, useState } from 'react'
import { championImage } from '../../data/champions'
import type { Cloud9Pools } from '../../data/cloud9Pools'
import type { LcsStage, LcsTendencies, LcsTeamTendencies } from '../../data/lcsTendencies'
import { currentPlanGameIndex } from '../draft-plans/draftPlanPresentation'
import { usePlanStore } from '../../store/planStore'
import { usePoolStore } from '../../store/poolStore'
import { useSeriesStore } from '../../store/seriesStore'
import { howTheyChange, scoutingLists, stageResult, whatOpponentsKnow, whatThisMeansForUs } from './scoutingPresentation'

const stages: { id: LcsStage; label: string }[] = [
  { id: 'all', label: 'All games' },
  { id: 'game1', label: 'Game 1' },
  { id: 'game2', label: 'Game 2' },
  { id: 'games3to5', label: 'Games 3 to 5' },
]

function currentStage(gameIndex: number): LcsStage {
  if (gameIndex === 0) return 'game1'
  if (gameIndex === 1) return 'game2'
  return 'games3to5'
}

function currentStageDescription(gameIndex: number): string {
  const stage = currentStage(gameIndex)
  if (stage === 'game1') return 'game 1'
  if (stage === 'game2') return 'game 2'
  return 'games 3 to 5'
}

function ScoutList({ list }: { list: ReturnType<typeof scoutingLists>[number] }) {
  return (
    <section aria-label={list.title} className="scout-list">
      <h3>{list.title}</h3>
      {list.champions.length ? (
        <ol>
          {list.champions.map((champion) => (
            <li className="scout-row" key={champion.id}>
              <img alt="" height="30" src={championImage(champion.id)} width="30" />
              <span className="scout-champion-name">{champion.name}</span>
              <span aria-hidden="true" className="scout-bar"><span style={{ width: `${champion.percentage}%` }} /></span>
              <span className="scout-count">{champion.count} of {champion.open} open games ({champion.percentage}%)
                {champion.result && <span className="scout-pick-result">{champion.result}</span>}
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="scout-empty-list">No entries for this stage.</p>}
    </section>
  )
}

function StageChangeList({
  title,
  rows,
  isCloud9,
}: {
  title: string
  rows: ReturnType<typeof howTheyChange>['bans']
  isCloud9: boolean
}) {
  return (
    <section aria-label={title} className="scout-change-list">
      <h4>{title}</h4>
      <ul>
        {rows.map((row) => (
          <li key={row.champion}>
            <strong>{row.name}</strong>
            <span>
              Game 1: {row.game1Percentage === null ? `not in ${isCloud9 ? 'our' : 'their'} top 8` : `${row.game1Percentage}%`}, games 3 to 5: {row.games3to5Percentage}%
            </span>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="scout-empty-list">No champion entries to compare.</p>}
    </section>
  )
}

function WhatItMeans({
  team,
  currentGameIndex,
}: {
  team: LcsTeamTendencies
  currentGameIndex: number
}) {
  const series = useSeriesStore((state) => state.series)
  const pools = usePoolStore((state) => state.pools)
  const plans = usePlanStore((state) => state.plans)
  const meaning = whatThisMeansForUs(
    team,
    currentStage(currentGameIndex),
    series,
    currentGameIndex,
    pools,
    plans,
  )

  return (
    <section aria-labelledby="scout-meaning-title" className="scout-meaning">
      <h3 id="scout-meaning-title">What this means for us</h3>
      <p>Before game {currentGameIndex + 1}, using their {currentStageDescription(currentGameIndex)}.</p>
      {meaning.kind === 'no-pools' ? (
        <p>No pools are set yet.</p>
      ) : meaning.kind === 'none' ? (
        <p>They rarely ban your free comfort champions.</p>
      ) : (
        <ul>
          {meaning.risks.map((risk) => (
            <li key={`${risk.playerName}-${risk.champion}`}>
              <strong>They ban {risk.championName} in {risk.count} of {risk.open} open games ({risk.percentage}%).</strong>{' '}
              {risk.isLastComfort
                ? `${risk.championName} is ${risk.playerName}'s last comfort champion.`
                : `${risk.championName} is one of ${risk.playerName}'s free comfort champions.`}{' '}
              {risk.planAnswers.length
                ? `Your plan: ${risk.planAnswers.join(', or else ')}.`
                : risk.planExists
                  ? 'Your plan has no answers left.'
                  : 'No plan yet for this ban.'}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function WhatOpponentsKnow({ team, currentGameIndex, pools, error }: {
  team: LcsTeamTendencies
  currentGameIndex: number
  pools: Cloud9Pools | null
  error: boolean
}) {
  const knowledge = pools ? whatOpponentsKnow(team.stages[currentStage(currentGameIndex)], pools) : null
  return (
    <section aria-labelledby="scout-meaning-title" className="scout-meaning">
      <h3 id="scout-meaning-title">What opponents know about us</h3>
      <p>Before game {currentGameIndex + 1}, using our {currentStageDescription(currentGameIndex)}.</p>
      {error ? <p role="alert">Could not load Cloud9's champions.</p> : !knowledge ? (
        <p>Loading Cloud9's champions…</p>
      ) : !knowledge.bans.length && !knowledge.firstPick ? (
        <p>No clear habit in this stage.</p>
      ) : (
        <ul>
          {knowledge.bans.map((ban) => (
            <li key={`${ban.role}-${ban.champion}`}>
              <strong>Opponents banned {ban.name} in {ban.count} of {ban.open} open games ({ban.percentage}%).</strong>{' '}
              {ban.name} is a comfort champion of our {ban.roleDescription}.
            </li>
          ))}
          {knowledge.firstPick && (
            <li>Our most common first pick: {knowledge.firstPick.name}, {knowledge.firstPick.count} of {knowledge.firstPick.open} open games.</li>
          )}
        </ul>
      )}
    </section>
  )
}

export function ScoutOpponentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const teamSelectRef = useRef<HTMLSelectElement>(null)
  const [data, setData] = useState<LcsTendencies | null>(null)
  const [selectedTeam, setSelectedTeam] = useState('')
  const [cloud9Pools, setCloud9Pools] = useState<Cloud9Pools | null>(null)
  const [cloud9Error, setCloud9Error] = useState(false)
  const [stage, setStage] = useState<LcsStage>('all')
  const series = useSeriesStore((state) => state.series)
  const currentGameIndex = currentPlanGameIndex(series)

  useEffect(() => {
    const dialog = dialogRef.current
    if (open && dialog && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog?.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    if (open && data) teamSelectRef.current?.focus()
  }, [data, open])

  useEffect(() => {
    if (!open || data) return
    let active = true
    void import('../../data/lcsTendencies').then((module) => {
      if (active) setData(module.lcsTendencies)
    })
    return () => {
      active = false
    }
  }, [data, open])

  useEffect(() => {
    if (!open || selectedTeam !== 'Cloud9 Kia' || cloud9Pools) return
    let active = true
    setCloud9Error(false)
    void import('../../data/cloud9Pools').then((module) => {
      if (active) setCloud9Pools(module.cloud9Pools)
    }).catch(() => {
      if (active) setCloud9Error(true)
    })
    return () => { active = false }
  }, [open, selectedTeam, cloud9Pools])

  const team = data?.teams.find((candidate) => candidate.name === selectedTeam)
  const stageData = team?.stages[stage]
  const isCloud9 = team?.name === 'Cloud9 Kia'
  const lists = useMemo(() => stageData ? scoutingLists(stageData, isCloud9) : [], [stageData, isCloud9])
  const changes = team ? howTheyChange(team) : null

  return (
    <dialog
      aria-labelledby="scout-dialog-title"
      className="scout-dialog"
      onClose={onClose}
      ref={dialogRef}
    >
      <header className="scout-dialog-heading">
        <div>
          <h2 id="scout-dialog-title">Scout opponent</h2>
          {data && <p>{data.source} · {data.firstMatchDate} to {data.lastMatchDate}</p>}
        </div>
        <button aria-label="Close scouting" className="scout-close" onClick={() => dialogRef.current?.close()} type="button">×</button>
      </header>

      <div className="scout-dialog-content">
        {!data ? <p>Loading opponent tendencies…</p> : (
          <>
            {team ? isCloud9 ? (
              <WhatOpponentsKnow currentGameIndex={currentGameIndex} error={cloud9Error} pools={cloud9Pools} team={team} />
            ) : (
              <WhatItMeans currentGameIndex={currentGameIndex} team={team} />
            ) : (
              <section aria-labelledby="scout-meaning-title" className="scout-meaning">
                <h3 id="scout-meaning-title">What this means for us</h3>
                <p>Choose an opponent to check your pools and plans.</p>
              </section>
            )}
            <div className="scout-controls">
              <label>
                <span>Opponent</span>
                <select
                  onChange={(event) => setSelectedTeam(event.target.value)}
                  ref={teamSelectRef}
                  value={selectedTeam}
                >
                  <option value="">Choose a team</option>
                  {data.teams.map((candidate) => <option key={candidate.name} value={candidate.name}>{candidate.name}</option>)}
                </select>
              </label>
              <div aria-label="Tendency stage" className="scout-stage-buttons">
                {stages.map((option) => (
                  <button
                    aria-pressed={stage === option.id}
                    className={stage === option.id ? 'is-selected' : ''}
                    key={option.id}
                    onClick={() => setStage(option.id)}
                    type="button"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            {team && stageData && (
              <>
                <p className="scout-sample-size">{team.name}: {stageData.games} games in {stageData.series} series, LCS {data.season} · {stageResult(stageData, stage)}</p>
                {stageData.games < 10 && <p className="scout-small-sample">Small sample: treat this as a hint.</p>}
                <p className="scout-open-explanation">Open games: nobody had picked the champion earlier in the series. Results show what happened, not why. A win has many causes.</p>
                <div className="scout-lists">
                  {lists.map((list) => <ScoutList key={list.key} list={list} />)}
                </div>
                <section aria-labelledby="scout-change-title" className="scout-changes">
                  <h3 id="scout-change-title">{isCloud9 ? 'How we change' : 'How they change'}</h3>
                  {changes?.available ? (
                    <div className="scout-change-columns">
                      <StageChangeList isCloud9={isCloud9} rows={changes.bans} title="Bans" />
                      <StageChangeList isCloud9={isCloud9} rows={changes.picks} title="Picks" />
                    </div>
                  ) : <p>{changes?.message}</p>}
                </section>
              </>
            )}
            {!team && <p className="scout-select-prompt">Choose a team to see their tendencies.</p>}
          </>
        )}
      </div>
    </dialog>
  )
}