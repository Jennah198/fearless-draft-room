import { DRAFT_ORDER, createSeries, placeChampion, teamOnTurn } from '../rules'
import type { ChampionId, DraftPlan, PlayerPool, PlayerRole, Series, Team } from '../rules'

const exampleBans: Record<Team, readonly ChampionId[]> = {
  us: ['Yone', 'Skarner', 'Aurora', 'Draven', 'Thresh'],
  them: ['Ambessa', 'Sylas', 'Camille', 'Caitlyn', 'Zeri'],
}

const examplePicks: readonly Record<Team, readonly ChampionId[]>[] = [
  {
    us: ['Vi', 'Ahri', 'Renekton', 'Jinx', 'Rell'],
    them: ['Taliyah', 'Varus', 'LeeSin', 'Jax', 'Braum'],
  },
  {
    us: ['Azir', 'Maokai', 'Gnar', 'Ashe', 'Leona'],
    them: ['Lucian', 'Nami', 'Nocturne', 'Galio', 'Rumble'],
  },
]

const examplePlans: readonly DraftPlan[] = [
  {
    id: 'example-mid-orianna',
    trigger: { kind: 'ban', champion: 'Orianna' },
    role: 'mid',
    answers: ['Syndra', 'Viktor'],
  },
  {
    id: 'example-top-ornn',
    trigger: { kind: 'pick', champion: 'Ornn' },
    role: 'top',
    answers: ['Gnar', 'Aatrox'],
  },
  {
    id: 'example-bot-kaisa',
    trigger: { kind: 'ban', champion: 'Kaisa' },
    role: 'bot',
    answers: ['Ezreal', 'Xayah'],
  },
  {
    id: 'example-support-nautilus',
    trigger: { kind: 'ban', champion: 'Nautilus' },
    role: 'support',
    answers: ['Rell', 'Leona'],
  },
  {
    id: 'example-jungle-nocturne',
    trigger: { kind: 'pick', champion: 'Nocturne' },
    role: 'jungle',
    answers: ['XinZhao', 'Sejuani'],
  },
]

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
  plans: readonly DraftPlan[]
} {
  const pools: Record<PlayerRole, PlayerPool> = {
    top: playerPool('top', 'Abel', ['Gnar', 'Aatrox', 'Ornn'], ['Renekton', 'KSante']),
    jungle: playerPool('jungle', 'Sami', ['Vi', 'Sejuani', 'XinZhao'], ['Maokai', 'MonkeyKing']),
    mid: playerPool('mid', 'Lulit', ['Ahri', 'Azir', 'Orianna'], ['Syndra', 'Viktor']),
    bot: playerPool('bot', 'Dawit', ['Jinx', 'Kaisa', 'Ezreal'], ['Ashe', 'Xayah']),
    support: playerPool('support', 'Hana', ['Rell', 'Nautilus', 'Rakan'], ['Leona', 'Alistar']),
  }
  let series = createSeries(5, 'hard')
  for (let gameIndex = 0; gameIndex < 2; gameIndex += 1) {
    const teamTurnCounts: Record<Team, { ban: number; pick: number }> = {
      us: { ban: 0, pick: 0 },
      them: { ban: 0, pick: 0 },
    }
    for (let turnIndex = 0; turnIndex < DRAFT_ORDER.length; turnIndex += 1) {
      const turn = DRAFT_ORDER[turnIndex]!
      const team = teamOnTurn(series.games[gameIndex]!, turnIndex)
      const teamTurnCountsForKind = teamTurnCounts[team][turn.kind]
      const champion = turn.kind === 'ban'
        ? exampleBans[team][teamTurnCountsForKind]
        : examplePicks[gameIndex]?.[team][teamTurnCountsForKind]
      if (!champion) throw new Error(`The example draft is missing ${team}'s ${turn.kind} ${teamTurnCountsForKind + 1}`)
      teamTurnCounts[team][turn.kind] += 1

      const placement = placeChampion(series, gameIndex, turnIndex, champion)
      if (!placement.ok) {
        throw new Error(
          `Could not place ${champion} in game ${gameIndex + 1}, turn ${turnIndex + 1}: ${JSON.stringify(placement.problem)}`,
        )
      }
      series = placement.series
    }
  }

  return { series, pools, plans: examplePlans }
}