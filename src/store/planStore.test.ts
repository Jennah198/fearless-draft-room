import { describe, expect, it } from 'vitest'
import type { PersistStorage } from 'zustand/middleware'
import { createSeriesStore } from './seriesStore'
import { createPlanStore, validateDraftPlan } from './planStore'
import type { DraftPlan } from '../rules'

type StoredPlans = { plans: readonly DraftPlan[] }

function memoryStorage() {
  const values = new Map<string, { state: StoredPlans; version?: number }>()
  const storage: PersistStorage<StoredPlans> = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => values.set(name, value),
    removeItem: (name) => values.delete(name),
  }
  return { storage, values }
}

const plan = (overrides: Partial<DraftPlan> = {}): DraftPlan => ({
  id: 'mid-if-they-ban-orianna',
  trigger: { kind: 'ban', champion: 'Orianna' },
  role: 'mid',
  answers: ['Syndra', 'Viktor'],
  ...overrides,
})

describe('plan store', () => {
  it('explains which draft plan fields are missing', () => {
    expect(validateDraftPlan({
      id: 'incomplete',
      trigger: { kind: 'ban', champion: null },
      role: null,
      answers: [],
    })).toEqual([
      { field: 'trigger', message: 'Choose a champion for the trigger.' },
      { field: 'role', message: 'Choose a player.' },
      { field: 'answers', message: 'Add at least one answer.' },
    ])
  })

  it('adds, updates, removes and restores saved plans', () => {
    const memory = memoryStorage()
    const store = createPlanStore(memory.storage)
    const otherPlan = plan({ id: 'top-if-they-pick-gnar', role: 'top' })

    expect(store.getState().addPlan(plan())).toBe(true)
    expect(store.getState().addPlan(otherPlan)).toBe(true)
    expect(store.getState().updatePlan(plan({ answers: ['Ahri', 'Azir'] }))).toBe(true)
    store.getState().removePlan(otherPlan.id)

    expect(memory.values.get('fearless-draft-room-plans')?.state).toEqual({ plans: store.getState().plans })
    const restored = createPlanStore(memory.storage)
    expect(restored.getState().plans).toEqual([plan({ answers: ['Ahri', 'Azir'] })])
  })

  it('refuses invalid additions and updates without changing saved plans', () => {
    const store = createPlanStore(memoryStorage().storage)
    store.getState().addPlan(plan())
    const before = store.getState().plans
    const invalidPlans = [
      plan({ id: 'no-answers', answers: [] }),
      plan({ id: 'repeated-answer', answers: ['Syndra', 'Syndra'] }),
      plan({ id: 'trigger-as-answer', answers: ['Orianna'] }),
      plan({ id: 'too-many-answers', answers: ['Syndra', 'Viktor', 'Ahri', 'Azir'] }),
    ]

    for (const invalid of invalidPlans) {
      expect(store.getState().addPlan(invalid)).toBe(false)
      expect(store.getState().updatePlan({ ...invalid, id: plan().id })).toBe(false)
      expect(store.getState().plans).toBe(before)
    }
  })

  it('replaces plans only when the entire replacement is valid', () => {
    const store = createPlanStore(memoryStorage().storage)
    store.getState().addPlan(plan())
    const before = store.getState().plans
    const replacement = [plan({ id: 'valid-replacement' }), plan({ id: 'invalid', answers: [] })]

    expect(store.getState().replacePlans(replacement)).toBe(false)
    expect(store.getState().plans).toBe(before)
    expect(store.getState().replacePlans([plan({ id: 'first' }), plan({ id: 'second' })])).toBe(true)
    expect(store.getState().plans.map(({ id }) => id)).toEqual(['first', 'second'])
  })

  it('keeps draft plans when a new series clears the draft entries', () => {
    const plans = createPlanStore(memoryStorage().storage)
    const series = createSeriesStore({
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => undefined,
    })
    plans.getState().addPlan(plan())
    series.getState().placeChampionAt(0, 6, 'Ahri')

    series.getState().resetDrafts()

    expect(series.getState().series.games[0]?.draft[6]).toBeNull()
    expect(plans.getState().plans).toEqual([plan()])
  })
})