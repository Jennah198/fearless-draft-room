import type { Suggestion } from './aiHelper'
import type { DraftFacts } from './draftFacts'

export interface SavedExample {
  facts: DraftFacts
  suggestions: Suggestion[]
  date: string
}

export const savedExample: SavedExample | null = null