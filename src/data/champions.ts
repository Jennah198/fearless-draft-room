import type { ChampionId } from '../rules'
import data from './champions.json'

export interface Champion {
  id: ChampionId
  /** The name players know. It can differ from the id: MonkeyKing is Wukong. */
  name: string
  /** Riot's classes, such as "Mage". These are not lanes. */
  tags: readonly string[]
}

/** The Data Dragon version the list and the images come from. */
export const DATA_VERSION = data.version

/** Every champion, in alphabetical order of name. */
export const CHAMPIONS: readonly Champion[] = data.champions

const byId = new Map(CHAMPIONS.map((champion) => [champion.id, champion]))

export const championById = (id: ChampionId): Champion | undefined => byId.get(id)

/** A square 120px portrait, served by Riot. */
export const championImage = (id: ChampionId): string =>
  `https://ddragon.leagueoflegends.com/cdn/${DATA_VERSION}/img/champion/${id}.png`

const plain = (text: string) =>
  text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')

const squash = (text: string) => plain(text).replaceAll(' ', '')

/** 0 is the best match; null is no match. */
function rank(champion: Champion, query: string): number | null {
  const name = squash(champion.name)
  if (name.startsWith(query)) return 0
  if (plain(champion.name).split(' ').some((word) => word.startsWith(query))) return 1
  if (name.includes(query)) return 2
  return null
}

/**
 * Champions matching what a coach types mid-draft, best first. Case, spaces
 * and punctuation don't matter: "kaisa", "lee s" and "mundo" all work.
 */
export function searchChampions(query: string): readonly Champion[] {
  const wanted = squash(query)
  if (!wanted) return CHAMPIONS
  return CHAMPIONS.flatMap((champion) => {
    const score = rank(champion, wanted)
    return score === null ? [] : [{ champion, score }]
  })
    .sort((a, b) => a.score - b.score)
    .map(({ champion }) => champion)
}
