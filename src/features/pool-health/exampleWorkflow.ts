import { createExample } from '../../data/example'
import type { PlayerPool, PlayerRole, Series } from '../../rules'

const overwriteMessage =
  'Load the example? This replaces all draft entries, including hidden games, and all player pools.'

export function loadExampleIfConfirmed(
  currentSeries: Series,
  confirm: (message: string) => boolean,
  replaceSeries: (series: Series) => void,
  replacePools: (pools: Record<PlayerRole, PlayerPool>) => void,
): boolean {
  const hasDraftEntries = currentSeries.games.some((game) =>
    game.draft.some((champion) => champion !== null),
  )
  if (hasDraftEntries && !confirm(overwriteMessage)) return false

  const example = createExample()
  replaceSeries(example.series)
  replacePools(example.pools)
  return true
}