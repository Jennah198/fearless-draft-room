import { expect, it } from 'vitest'
import { createExample } from '../../data/example'
import { savedSuggestionsForFacts } from './aiHelper'
import { draftFacts } from './draftFacts'
import { savedExample } from './savedExample'

it('keeps the saved answer matching game three of the example series', () => {
  const { series, pools } = createExample()

  expect(savedSuggestionsForFacts(draftFacts(series, 2, pools))?.suggestions)
    .toEqual(savedExample?.suggestions)
  expect(savedExample?.suggestions).toHaveLength(3)
  expect(savedSuggestionsForFacts(draftFacts(series, 3, pools))).toBeNull()
})
