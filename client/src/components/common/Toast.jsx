const TOAST_TONES = {
  inverse:
    'bg-light-inverse-surface dark:bg-dark-primary-container text-light-inverse-on-surface dark:text-dark-on-primary-container',
  success: 'bg-success-container text-on-success-container border border-success/30',
  warning: 'bg-warning-container text-on-warning-container border border-warning/30',
  error:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error',
}

export function Toast({
  open = false,
  message,
  tone = 'inverse',
  icon = 'check_circle',
  position = 'floating',
  onClose,
  className = '',
}) {
  if (!open || !message) return null

  const toneClass = TOAST_TONES[tone] || TOAST_TONES.inverse
  const positionClass =
    position === 'floating'
      ? 'fixed bottom-20 md:bottom-6 right-6 z-50 shadow-lg'
      : 'w-full'

  return (
    <div
      role="status"
      className={`px-gutter-md py-gutter-sm rounded-md flex items-center justify-between gap-gutter-sm ${positionClass} ${toneClass} ${className}`}
    >
      <div className="flex items-center gap-gutter-sm min-w-0">
        {icon ? (
          <span
            className={`material-symbols-outlined text-title-md shrink-0 ${
              tone === 'inverse' ? 'text-light-inverse-primary dark:text-dark-primary' : ''
            }`}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        <span className="font-label text-label-md">{message}</span>
      </div>

      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          className="font-label text-label-sm underline shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
        >
          Dismiss
        </button>
      ) : null}
    </div>
  )
}
