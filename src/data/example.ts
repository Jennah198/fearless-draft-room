import { DRAFT_ORDER, createSeries, placeChampion, teamOnTurn } from '../rules'
import type { ChampionId, PlayerPool, PlayerRole, Series } from '../rules'
import { CHAMPIONS } from './champions'

const playerPool = (
  role: PlayerRole,
  name: string,
  comfort: ChampionId[],
  playable: ChampionId[],
): PlayerPool => ({
  role,
  name,
  champions: [
    ...comfort.map((champion) => ({ champion, level: 'comfort' as const })),
    ...playable.map((champion) => ({ champion, level: 'playable' as const })),
  ],
})

export function createExample(): {
  series: Series
  pools: Record<PlayerRole, PlayerPool>
} {
  const pools: Record<PlayerRole, PlayerPool> = {
    top: playerPool('top', 'Abel', ['Gnar', 'Aatrox', 'Ornn'], ['Renekton', 'KSante']),
    jungle: playerPool('jungle', 'Sami', ['Vi', 'Sejuani', 'XinZhao'], ['Maokai', 'MonkeyKing']),
    mid: playerPool('mid', 'Lulit', ['Ahri', 'Azir', 'Orianna'], ['Syndra', 'Viktor']),
    bot: playerPool('bot', 'Dawit', ['Jinx', 'Kaisa', 'Ezreal'], ['Ashe', 'Xayah']),
    support: playerPool('support', 'Hana', ['Rell', 'Nautilus', 'Rakan'], ['Leona', 'Alistar']),
  }
  const poolChampions = new Set(
    Object.values(pools).flatMap((pool) => pool.champions.map((entry) => entry.champion)),
  )
  const draftChampions = CHAMPIONS
    .map(({ id }) => id)
    .filter((champion) => !poolChampions.has(champion))
  const requiredDraftChampions = DRAFT_ORDER.length * 2 - 2
  if (draftChampions.length < requiredDraftChampions) {
    throw new Error(`The champion catalog needs ${requiredDraftChampions} unique champions for the example draft`)
  }

  let nextDraftChampion = 0
  const takeDraftChampion = () => {
    const champion = draftChampions[nextDraftChampion]
    if (!champion) throw new Error('The example draft ran out of unique champions')
    nextDraftChampion += 1
    return champion
  }

  let series = createSeries(5, 'hard')
  for (let gameIndex = 0; gameIndex < 2; gameIndex += 1) {
    let ourPickNumber = 0
    for (let turnIndex = 0; turnIndex < DRAFT_ORDER.length; turnIndex += 1) {
      const turn = DRAFT_ORDER[turnIndex]!
      const team = teamOnTurn(series.games[gameIndex]!, turnIndex)
      const champion = turn.kind === 'pick' && team === 'us' && ourPickNumber === 0
        ? gameIndex === 0 ? 'Ahri' : 'Azir'
        : takeDraftChampion()

      if (turn.kind === 'pick' && team === 'us') ourPickNumber += 1

      const placement = placeChampion(series, gameIndex, turnIndex, champion)
      if (!placement.ok) {
        throw new Error(
          `Could not place ${champion} in game ${gameIndex + 1}, turn ${turnIndex + 1}: ${JSON.stringify(placement.problem)}`,
        )
      }
      series = placement.series
    }
  }

  return { series, pools }
}