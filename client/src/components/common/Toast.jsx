import { useEffect } from 'react'

const TOAST_TONES = {
  inverse:
    'bg-light-inverse-surface dark:bg-dark-primary-container text-light-inverse-on-surface dark:text-dark-on-primary-container border border-light-outline/30 dark:border-dark-outline',
  info:
    'bg-light-inverse-surface dark:bg-dark-surface-container-high text-light-inverse-on-surface dark:text-dark-on-surface border border-light-outline/30 dark:border-dark-outline',
  success:
    'bg-success-container text-on-success-container border border-success/40',
  warning:
    'bg-warning-container text-on-warning-container border border-warning/40',
  error:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error',
}

const DEFAULT_ICONS = {
  inverse: 'check_circle',
  info: 'info',
  success: 'check_circle',
  warning: 'warning',
  error: 'error',
}

export function Toast({
  open = false,
  message,
  tone = 'inverse',
  icon,
  position = 'floating',
  duration = 0,
  onClose,
  className = '',
}) {
  useEffect(() => {
    if (!open || !duration || duration <= 0 || !onClose) {
      return undefined
    }

    const timer = setTimeout(() => {
      onClose()
    }, duration)

    return () => clearTimeout(timer)
  }, [open, duration, message, onClose])

  if (!open || !message) return null

  const toneClass = TOAST_TONES[tone] || TOAST_TONES.inverse
  const resolvedIcon = icon === undefined ? DEFAULT_ICONS[tone] || 'check_circle' : icon
  const positionClass =
    position === 'floating'
      ? 'fixed bottom-4 inset-x-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-md z-50 shadow-elevated animate-toast-in'
      : 'w-full'

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`px-gutter-md py-gutter-sm rounded-md flex items-center justify-between gap-gutter-sm transition-all duration-200 ease-out ${positionClass} ${toneClass} ${className}`}
    >
      <div className="flex items-center gap-gutter-sm min-w-0">
        {resolvedIcon ? (
          <span
            className={`material-symbols-outlined text-title-md shrink-0 ${
              tone === 'inverse'
                ? 'text-light-inverse-primary dark:text-dark-primary'
                : tone === 'info'
                  ? 'text-light-inverse-primary dark:text-dark-primary'
                  : ''
            }`}
            aria-hidden="true"
          >
            {resolvedIcon}
          </span>
        ) : null}
        <span className="font-label text-label-md leading-snug">{message}</span>
      </div>

      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="font-label text-label-sm underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  )
}
