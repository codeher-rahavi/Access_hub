import { useCallback, useMemo, useState } from 'react'
import { Toast } from '../../components/common/Toast'
import { ToastContext } from './toastContextInstance'

export function ToastProvider({ children }) {
  const [toastState, setToastState] = useState({
    open: false,
    message: '',
    tone: 'success',
    duration: 5000,
    key: 0,
  })

  const showToast = useCallback(
    (message, { tone = 'success', duration = 5000 } = {}) => {
      if (!message) return
      setToastState((prev) => ({
        open: true,
        message,
        tone,
        duration,
        key: prev.key + 1,
      }))
    },
    [],
  )

  const hideToast = useCallback(() => {
    setToastState((prev) => ({ ...prev, open: false }))
  }, [])

  const value = useMemo(
    () => ({
      showToast,
      hideToast,
    }),
    [showToast, hideToast],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast
        key={toastState.key}
        open={toastState.open}
        message={toastState.message}
        tone={toastState.tone}
        duration={toastState.duration}
        position="floating"
        onClose={hideToast}
      />
    </ToastContext.Provider>
  )
}
