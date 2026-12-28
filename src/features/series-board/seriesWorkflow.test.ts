import { describe, expect, it, vi } from 'vitest'
import { resetDraftsIfConfirmed } from './seriesWorkflow'

describe('resetDraftsIfConfirmed', () => {
  it('leaves the series unchanged when confirmation is canceled', () => {
    const resetDrafts = vi.fn()
    const confirm = vi.fn(() => false)

    expect(resetDraftsIfConfirmed(confirm, resetDrafts)).toBe(false)
    expect(confirm).toHaveBeenCalledOnce()
    expect(resetDrafts).not.toHaveBeenCalled()
  })

  it('resets drafts after confirmation', () => {
    const resetDrafts = vi.fn()
    const confirm = vi.fn(() => true)

    expect(resetDraftsIfConfirmed(confirm, resetDrafts)).toBe(true)
    expect(confirm).toHaveBeenCalledOnce()
    expect(resetDrafts).toHaveBeenCalledOnce()
  })
})