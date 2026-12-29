import type { Suggestion } from './aiHelper'
import type { DraftFacts } from './draftFacts'

export interface SavedExample {
  facts: DraftFacts
  suggestions: Suggestion[]
  date: string
}

/** A real answer for game 3 of the example series, exactly as the live site showed it. */
export const savedExample: SavedExample | null = {
  date: '29 December 2026',
  facts: {
    gameNumber: 3,
    bestOf: 5,
    mode: 'hard',
    ourSide: 'blue',
    firstPick: 'us',
    draft: {
      us: {
        bans: [],
        picks: [],
      },
      them: {
        bans: [],
        picks: [],
      },
    },
    roles: {
      top: {
        comfort: ['Aatrox', 'Ornn'],
        playable: ['KSante'],
      },
      jungle: {
        comfort: ['Sejuani', 'XinZhao'],
        playable: ['MonkeyKing'],
      },
      mid: {
        comfort: ['Orianna'],
        playable: ['Syndra', 'Viktor'],
      },
      bot: {
        comfort: ['Kaisa', 'Ezreal'],
        playable: ['Xayah'],
      },
      support: {
        comfort: ['Nautilus', 'Rakan'],
        playable: ['Alistar'],
      },
    },
  },
  suggestions: [
    {
      role: 'mid',
      play: 'Syndra',
      save: 'Orianna',
      reason: 'Mid has only 1 comfort champion left and 2 more games after this one.',
    },
    {
      role: 'top',
      play: 'Aatrox',
      save: null,
      reason: 'Top has 2 comfort champions left and 2 more games after this one.',
    },
    {
      role: 'jungle',
      play: 'Sejuani',
      save: null,
      reason: 'Jungle has 2 comfort champions left and 2 more games after this one.',
    },
  ],
}
