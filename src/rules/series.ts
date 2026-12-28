import { DRAFT_ORDER } from './draftOrder'
import type { BestOf, FearlessMode, Game, Series } from './types'

export function createGame(): Game {
  return {
    blueSide: 'us',
    firstPick: 'us',
    draft: DRAFT_ORDER.map(() => null),
  }
}

export function createSeries(bestOf: BestOf, mode: FearlessMode = 'hard'): Series {
  return { bestOf, mode, games: Array.from({ length: bestOf }, createGame) }
}

export function gameAt(series: Series, gameIndex: number): Game {
  const game = series.games[gameIndex]
  if (!game) throw new RangeError(`No game ${gameIndex} in this series`)
  return game
}
