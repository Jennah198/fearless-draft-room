import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import type { DraftPlan } from '../rules'

export interface PlanStore {
  plans: readonly DraftPlan[]
  addPlan: (plan: DraftPlan) => boolean
  updatePlan: (plan: DraftPlan) => boolean
  removePlan: (id: string) => void
  replacePlans: (plans: readonly DraftPlan[]) => boolean
}

type PersistedPlans = Pick<PlanStore, 'plans'>

function isValidPlan(plan: DraftPlan): boolean {
  return plan.answers.length > 0 &&
    new Set(plan.answers).size === plan.answers.length &&
    !plan.answers.includes(plan.trigger.champion)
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