'use client'

import { useCallback, useEffect, useState } from 'react'

/**
 * Guards against closing a dirty form / reloading the page.
 */
export function useUnsavedGuard(dirty: boolean) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingClose, setPendingClose] = useState<null | (() => void)>(null)

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const requestClose = useCallback(
    (onConfirm: () => void) => {
      if (!dirty) {
        onConfirm()
        return
      }
      setPendingClose(() => onConfirm)
      setConfirmOpen(true)
    },
    [dirty],
  )

  const confirmDiscard = useCallback(() => {
    pendingClose?.()
    setPendingClose(null)
    setConfirmOpen(false)
  }, [pendingClose])

  const cancelDiscard = useCallback(() => {
    setPendingClose(null)
    setConfirmOpen(false)
  }, [])

  return {
    confirmOpen,
    setConfirmOpen,
    requestClose,
    confirmDiscard,
    cancelDiscard,
  }
}
