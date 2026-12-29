import { useEffect, useMemo, useRef, useState } from 'react'
import { championById, type Champion } from '../../data/champions'
import { ChampionSearch } from '../../components/ChampionSearch'
import { PLAYER_ROLES, type ChampionId, type DraftPlan, type PlayerRole } from '../../rules'
import { MAX_PLAN_ANSWERS, usePlanStore, validateDraftPlan } from '../../store/planStore'
import { usePoolStore } from '../../store/poolStore'

const roleLabels: Record<PlayerRole, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  bot: 'Bot',
  support: 'Support',
}

function championName(championId: ChampionId): string {
  return championById(championId)?.name ?? championId
}

function answerListText(answers: readonly ChampionId[]): string {
  return answers.map(championName).reduce((text, answer, index) =>
    `${text}${index === 0 ? '' : index === answers.length - 1 ? ', or else ' : ', '}${answer}`,
  '')
}

export function DraftPlanEditor({
  plan,
  onClose,
}: {
  plan: DraftPlan | null
  onClose: (deleted: boolean) => void
}) {
  const [id] = useState(() => plan?.id ?? crypto.randomUUID())
  const [triggerKind, setTriggerKind] = useState<'ban' | 'pick'>(plan?.trigger.kind ?? 'ban')
  const [triggerChampion, setTriggerChampion] = useState<ChampionId | null>(plan?.trigger.champion ?? null)
  const [role, setRole] = useState<PlayerRole | null>(plan?.role ?? null)
  const [answers, setAnswers] = useState<ChampionId[]>(() => [...(plan?.answers ?? [])])
  const pools = usePoolStore((state) => state.pools)
  const addPlan = usePlanStore((state) => state.addPlan)
  const updatePlan = usePlanStore((state) => state.updatePlan)
  const removePlan = usePlanStore((state) => state.removePlan)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerKindRef = useRef<HTMLSelectElement>(null)
  const deletedRef = useRef(false)
  const rolePool = role ? pools[role] : null
  const poolEntries = rolePool?.champions ?? []
  const orderedPoolEntries = useMemo(
    () => [...poolEntries].sort((left, right) => left.level === right.level ? 0 : left.level === 'comfort' ? -1 : 1),
    [poolEntries],
  )
  const excludedChampions = [...poolEntries.map(({ champion }) => champion), ...answers]
  const draft = {
    id,
    trigger: { kind: triggerKind, champion: triggerChampion },
    role,
    answers,
  }
  const validationErrors = validateDraftPlan(draft)
  const errorsFor = (field: 'trigger' | 'role' | 'answers') =>
    validationErrors.filter((error) => error.field === field)
  const answerSearchDisabled = answers.length >= MAX_PLAN_ANSWERS
  const roleName = role ? pools[role].name.trim() || roleLabels[role] : 'a player'
  const triggerName = triggerChampion ? championName(triggerChampion) : 'a champion'
  const sentenceAnswers = answerListText(answers) || 'an answer'

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    triggerKindRef.current?.focus()
  }, [])

  function closeDialog() {
    dialogRef.current?.close()
  }

  function toggleAnswer(champion: ChampionId) {
    setAnswers((current) => current.includes(champion)
      ? current.filter((answer) => answer !== champion)
      : current.length < MAX_PLAN_ANSWERS ? [...current, champion] : current)
  }

  function moveAnswer(index: number, direction: -1 | 1) {
    setAnswers((current) => {
      const next = [...current]
      const target = index + direction
      if (target < 0 || target >= next.length) return current
      const moving = next[index]!
      next[index] = next[target]!
      next[target] = moving
      return next
    })
  }

  function addSearchedChampion(champion: Champion) {
    setAnswers((current) => current.length < MAX_PLAN_ANSWERS && !current.includes(champion.id)
      ? [...current, champion.id]
      : current)
  }

  function savePlan() {
    if (validationErrors.length) return
    const candidate: DraftPlan = {
      id,
      trigger: { kind: triggerKind, champion: triggerChampion! },
      role: role!,
      answers,
    }
    const saved = plan ? updatePlan(candidate) : addPlan(candidate)
    if (saved) closeDialog()
  }

  function deletePlan() {
    if (!plan) return
    removePlan(plan.id)
    deletedRef.current = true
    closeDialog()
  }

  function handleClose() {
    onClose(deletedRef.current)
  }

  return (
    <dialog
      aria-labelledby="draft-plan-editor-title"
      className="pool-editor draft-plan-editor"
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
          <p>Saved for the whole series</p>
          <h2 id="draft-plan-editor-title">{plan ? 'Edit draft plan' : 'Add a plan'}</h2>
        </div>
        <button aria-label="Close plan editor" className="pool-dialog-close" onClick={closeDialog} type="button">
          ×
        </button>
      </header>

      <form className="draft-plan-editor-form" onSubmit={(event) => {
        event.preventDefault()
        savePlan()
      }}>
        <div className="pool-editor-content draft-plan-editor-content">
          <div className="draft-plan-field">
            <div className="draft-plan-trigger-controls">
              <label>
                <span>They</span>
                <select
                  onChange={(event) => setTriggerKind(event.target.value as 'ban' | 'pick')}
                  ref={triggerKindRef}
                  value={triggerKind}
                >
                  <option value="ban">ban</option>
                  <option value="pick">pick</option>
                </select>
              </label>
              <ChampionSearch
                hint="↑ ↓ to browse · Enter to choose"
                hideResultsWhenEmpty
                id="draft-plan-trigger-search"
                label="Champion"
                onSelect={(champion) => setTriggerChampion(champion.id)}
                placeholder={triggerChampion ? championName(triggerChampion) : 'Type a champion name…'}
                resultsClassName="draft-plan-search-results"
              />
            </div>
            {errorsFor('trigger').map(({ message }) => <p className="draft-plan-field-error" key={message}>{message}</p>)}
          </div>

          <label className="draft-plan-field draft-plan-player-field">
            <span>Then</span>
            <select onChange={(event) => setRole(event.target.value ? event.target.value as PlayerRole : null)} value={role ?? ''}>
              <option value="">Choose a player</option>
              {PLAYER_ROLES.map((playerRole) => (
                <option key={playerRole} value={playerRole}>{pools[playerRole].name || roleLabels[playerRole]}</option>
              ))}
            </select>
            {errorsFor('role').map(({ message }) => <span className="draft-plan-field-error" key={message}>{message}</span>)}
          </label>

          <section aria-labelledby="draft-plan-answers-title" className="draft-plan-answer-editor">
            <h3 id="draft-plan-answers-title">Answers, best first</h3>
            {orderedPoolEntries.length > 0 ? (
              <div aria-label={`${roleName} pool champions`} className="draft-plan-pool-choices">
                {orderedPoolEntries.map(({ champion, level: poolLevel }) => {
                  const selected = answers.includes(champion)
                  return (
                    <button
                      aria-pressed={selected}
                      className={selected ? 'is-selected' : ''}
                      disabled={!selected && answers.length >= MAX_PLAN_ANSWERS}
                      key={champion}
                      onClick={() => toggleAnswer(champion)}
                      type="button"
                    >
                      {championName(champion)} <span>{poolLevel}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="draft-plan-pool-hint">{role ? 'No champions in this player’s pool yet.' : 'Choose a player to see their pool champions.'}</p>
            )}

            {answers.length > 0 ? (
              <ol aria-label="Ordered plan answers" className="draft-plan-answer-list">
                {answers.map((answer, index) => (
                  <li key={`${answer}-${index}`}>
                    <span>{index + 1}. {championName(answer)}</span>
                    <div>
                      <button aria-label={`Move ${championName(answer)} up`} disabled={index === 0} onClick={() => moveAnswer(index, -1)} type="button">↑</button>
                      <button aria-label={`Move ${championName(answer)} down`} disabled={index === answers.length - 1} onClick={() => moveAnswer(index, 1)} type="button">↓</button>
                      <button aria-label={`Remove ${championName(answer)}`} onClick={() => toggleAnswer(answer)} type="button">Remove</button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="draft-plan-pool-hint">No answers added yet.</p>
            )}
            {errorsFor('answers').map(({ message }) => <p className="draft-plan-field-error" key={message}>{message}</p>)}
          </section>

          <ChampionSearch
            disabled={answerSearchDisabled}
            excludedChampions={excludedChampions}
            hint={answerSearchDisabled ? 'Remove an answer before adding another.' : '↑ ↓ to browse · Enter to add an answer'}
            hideResultsWhenEmpty
            id="draft-plan-answer-search"
            label="Search other champions"
            onSelect={addSearchedChampion}
            resultsClassName="draft-plan-search-results"
          />

          <p aria-live="polite" className="draft-plan-preview">
            If they {triggerKind} {triggerName}, {roleName} picks {sentenceAnswers}.
          </p>

          <div className="draft-plan-editor-actions">
            {plan && <button className="draft-plan-delete" onClick={deletePlan} type="button">Delete plan</button>}
            <div>
              <button onClick={closeDialog} type="button">Cancel</button>
              <button className="draft-plan-save" type="submit">Save plan</button>
            </div>
          </div>
        </div>
      </form>
    </dialog>
  )
}