import { describe, expect, it } from 'vitest'
import { searchChampions } from '../../data/champions'
import { answerToFocusAfterInvalidSave, planAnswerSearchEmptyMessage } from './draftPlanEditorHelpers'

describe('draft plan editor helpers', () => {
  it.each([
    { answers: ['Yone', 'Zeri', 'Syndra'] as const },
    { answers: ['Zeri', 'Yone', 'Syndra'] as const },
    { answers: ['Zeri', 'Syndra', 'Yone'] as const },
  ])('focuses the trigger champion wherever it appears in the answers', ({ answers }) => {
    expect(answerToFocusAfterInvalidSave('Yone', answers)).toBe('Yone')
  })

  it('falls back to the first answer when the trigger is not an answer', () => {
    expect(answerToFocusAfterInvalidSave('Yone', ['Zeri', 'Syndra'])).toBe('Zeri')
    expect(answerToFocusAfterInvalidSave('Yone', [])).toBeNull()
  })

  it('explains that a matching champion is already an answer', () => {
    expect(planAnswerSearchEmptyMessage(searchChampions('syndra'), [], ['Syndra'], 'Lulit'))
      .toBe('Syndra is already an answer.')
  })

  it('directs a matching pool champion to the pool choices', () => {
    expect(planAnswerSearchEmptyMessage(searchChampions('syndra'), ['Syndra'], [], 'Lulit'))
      .toBe('Syndra is in Lulit’s pool. Choose them above.')
  })
})