import { DRAFT_ORDER, teamOnTurn, type TurnKind } from './draftOrder'
import { createGame, createSeries } from './series'
import type { ChampionId, FearlessMode, Game, Series, Team } from './types'

type Drafted = Partial<Record<`${Team}${'Pick' | 'Ban'}s`, ChampionId[]>>

/** The turns a team has for one kind of action, in draft order. */
export function turnsOf(game: Game, team: Team, kind: TurnKind): number[] {
  return DRAFT_ORDER.flatMap((turn, i) =>
    turn.kind === kind && teamOnTurn(game, i) === team ? [i] : [],
  )
}

/** Builds a series for tests from what each team picked and banned. */
export function seriesOf(mode: FearlessMode, ...drafted: Drafted[]): Series {
  const series = createSeries(5, mode)
  const games = series.games.map((_, gameIndex) => {
    const game = createGame()
    const draft = [...game.draft]
    const fill = (team: Team, kind: TurnKind, champions: ChampionId[] = []) => {
      const turns = turnsOf(game, team, kind)
      champions.forEach((champion, i) => (draft[turns[i]!] = champion))
    }
    const d = drafted[gameIndex] ?? {}
    fill('us', 'pick', d.usPicks)
    fill('them', 'pick', d.themPicks)
    fill('us', 'ban', d.usBans)
    fill('them', 'ban', d.themBans)
    return { ...game, draft }
  })
  return { ...series, games }
}
