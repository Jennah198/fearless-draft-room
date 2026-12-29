import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import type { ChampionId, DraftPlan, PlayerRole } from '../rules'

export const MAX_PLAN_ANSWERS = 3

export interface DraftPlanDraft {
  id: string
  trigger: { kind: 'ban' | 'pick'; champion: ChampionId | null } | null
  role: PlayerRole | null
  answers: readonly ChampionId[]
}

export interface DraftPlanValidationError {
  field: 'trigger' | 'role' | 'answers'
  message: string
}

export function validateDraftPlan(plan: DraftPlanDraft): DraftPlanValidationError[] {
  const errors: DraftPlanValidationError[] = []
  if (!plan.trigger?.champion) {
    errors.push({ field: 'trigger', message: 'Choose a champion for the trigger.' })
  }
  if (!plan.role) errors.push({ field: 'role', message: 'Choose a player.' })
  if (plan.answers.length === 0) errors.push({ field: 'answers', message: 'Add at least one answer.' })
  if (plan.answers.length > MAX_PLAN_ANSWERS) {
    errors.push({ field: 'answers', message: `Use no more than ${MAX_PLAN_ANSWERS} answers.` })
  }
  if (new Set(plan.answers).size !== plan.answers.length) {
    errors.push({ field: 'answers', message: 'Choose each answer only once.' })
  }
  if (plan.trigger?.champion && plan.answers.includes(plan.trigger.champion)) {
    errors.push({ field: 'answers', message: 'The trigger champion cannot be an answer.' })
  }
  return errors
}

export interface PlanStore {
  plans: readonly DraftPlan[]
  addPlan: (plan: DraftPlan) => boolean
  updatePlan: (plan: DraftPlan) => boolean
  removePlan: (id: string) => void
  replacePlans: (plans: readonly DraftPlan[]) => boolean
}

type PersistedPlans = Pick<PlanStore, 'plans'>

function isValidPlan(plan: DraftPlan): boolean {
  return validateDraftPlan(plan).length === 0
}

function areValidPlans(plans: readonly DraftPlan[]): boolean {
  return plans.every(isValidPlan) && new Set(plans.map((plan) => plan.id)).size === plans.length
}

export function createPlanStore(storage?: PersistStorage<PersistedPlans>) {
  return create<PlanStore>()(
    persist(
      (set, get) => ({
        plans: [],
        addPlan: (plan) => {
          const plans = get().plans
          if (!isValidPlan(plan) || plans.some((saved) => saved.id === plan.id)) return false
          set({ plans: [...plans, plan] })
          return true
        },
        updatePlan: (plan) => {
          const plans = get().plans
          const index = plans.findIndex((saved) => saved.id === plan.id)
          if (index === -1 || !isValidPlan(plan)) return false
          set({ plans: plans.with(index, plan) })
          return true
        },
        removePlan: (id) => set(({ plans }) => ({ plans: plans.filter((plan) => plan.id !== id) })),
        replacePlans: (plans) => {
          if (!areValidPlans(plans)) return false
          set({ plans })
          return true
        },
      }),
      {
        name: 'fearless-draft-room-plans',
        partialize: ({ plans }) => ({ plans }),
        ...(storage ? { storage } : {}),
      },
    ),
  )
}

export const usePlanStore = createPlanStore()