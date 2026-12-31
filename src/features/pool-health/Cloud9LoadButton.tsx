import { useState } from 'react'
import type { ConfirmationRequest } from '../../components/ConfirmationDialog'
import { usePoolStore } from '../../store/poolStore'
import { cloud9PlayerPools, poolsHaveChampions } from './cloud9Workflow'

export function Cloud9LoadButton({ onRequestConfirmation, focusFallback }: {
  onRequestConfirmation: (request: ConfirmationRequest) => void
  focusFallback?: () => HTMLElement | null
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  function requestLoad(opener: HTMLButtonElement) {
    if (loading) return
    setLoading(true)
    setError(false)
    void import('../../data/cloud9Pools').then(({ cloud9Pools }) => {
      const apply = () => {
        usePoolStore.getState().replacePools(cloud9PlayerPools(cloud9Pools))
        requestAnimationFrame(() => {
          if (!opener.isConnected) focusFallback?.()?.focus()
        })
      }
      if (!poolsHaveChampions(usePoolStore.getState().pools)) {
        apply()
        return
      }
      onRequestConfirmation({
        title: "Load Cloud9's champions?",
        message: 'This replaces all five player pools. Your draft and plans will not change.',
        confirmLabel: "Load Cloud9's champions",
        keepLabel: 'Keep my pools',
        opener,
        focusFallback,
        onConfirm: apply,
      })
    }).catch(() => setError(true)).finally(() => setLoading(false))
  }

  return (
    <div className="cloud9-load">
      <button aria-disabled={loading} className="load-example-button" onClick={(event) => requestLoad(event.currentTarget)} type="button">
        {loading ? 'Loading…' : "Load Cloud9's champions"}
      </button>
      <p>From their LCS 2026 picks. Comfort: picked in 4 or more games. Match data provided by GRID.</p>
      {error && <p role="alert">Could not load Cloud9's champions. Please try again.</p>}
    </div>
  )
}
