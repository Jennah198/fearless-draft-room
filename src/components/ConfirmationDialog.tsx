import { useEffect, useRef } from 'react'

export interface ConfirmationRequest {
  title: string
  message: string
  confirmLabel: string
  keepLabel?: string
  opener: HTMLElement
  focusFallback?: () => HTMLElement | null
  onConfirm: () => void
}

export function ConfirmationDialog({
  request,
  onClose,
}: {
  request: ConfirmationRequest | null
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const keepButtonRef = useRef<HTMLButtonElement>(null)
  const requestRef = useRef(request)
  requestRef.current = request

  useEffect(() => {
    const dialog = dialogRef.current
    if (request && dialog && !dialog.open) {
      dialog.showModal()
      keepButtonRef.current?.focus()
    }
  }, [request])

  function closeDialog() {
    dialogRef.current?.close()
  }

  function handleClose() {
    const closedRequest = requestRef.current
    requestRef.current = null
    onClose()
    if (closedRequest) {
      requestAnimationFrame(() => {
        const target = closedRequest.opener.isConnected
          ? closedRequest.opener
          : closedRequest.focusFallback?.()
        target?.focus()
      })
    }
  }

  return (
    <dialog
      aria-describedby="confirmation-message"
      aria-labelledby="confirmation-title"
      className="confirmation-dialog"
      onCancel={(event) => {
        event.preventDefault()
        closeDialog()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          closeDialog()
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const bounds = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) closeDialog()
      }}
      onClose={handleClose}
      ref={dialogRef}
    >
      {request && (
        <>
          <h2 id="confirmation-title">{request.title}</h2>
          <p id="confirmation-message">{request.message}</p>
          <div className="confirmation-actions">
            <button className="confirmation-keep" onClick={closeDialog} ref={keepButtonRef} type="button">
              {request.keepLabel ?? 'Keep my series'}
            </button>
            <button
              className="confirmation-proceed"
              onClick={() => {
                request.onConfirm()
                closeDialog()
              }}
              type="button"
            >
              {request.confirmLabel}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}