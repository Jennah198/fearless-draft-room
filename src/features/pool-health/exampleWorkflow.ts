import { createExample } from '../../data/example'
import type { DraftPlan, PlayerPool, PlayerRole, Series } from '../../rules'

const overwriteMessage =
  'Load the example? This replaces all draft entries, including hidden games, player pools, and saved draft plans.'

export function loadExampleIfConfirmed(
  currentSeries: Series,
  currentPlans: readonly DraftPlan[],
  confirm: (message: string) => boolean,
  replaceSeries: (series: Series) => void,
  replacePools: (pools: Record<PlayerRole, PlayerPool>) => void,
  replacePlans: (plans: readonly DraftPlan[]) => void,
): boolean {
  const hasDraftEntries = currentSeries.games.some((game) =>
    game.draft.some((champion) => champion !== null),
  )
  if ((hasDraftEntries || currentPlans.length > 0) && !confirm(overwriteMessage)) return false

  const example = createExample()
  replaceSeries(example.series)
  replacePools(example.pools)
  replacePlans(example.plans)
  return true
}