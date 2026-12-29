import type { Champion } from '../../data/champions'
import type { ChampionId } from '../../rules'

export function answerToFocusAfterInvalidSave(
  triggerChampion: ChampionId | null,
  answers: readonly ChampionId[],
): ChampionId | null {
  return triggerChampion && answers.includes(triggerChampion) ? triggerChampion : answers[0] ?? null
}

export function planAnswerSearchEmptyMessage(
  matchingChampions: readonly Champion[],
  poolChampions: readonly ChampionId[],
  answers: readonly ChampionId[],
  playerName: string,
): string | undefined {
  const existingAnswer = matchingChampions.find(({ id }) => answers.includes(id))
  if (existingAnswer) return `${existingAnswer.name} is already an answer.`

  const poolChampion = matchingChampions.find(({ id }) => poolChampions.includes(id))
  if (poolChampion) return `${poolChampion.name} is in ${playerName}’s pool. Choose them above.`

  return undefined
}