const TONE_STYLES = {
  info: {
    container:
      'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant',
    iconColor: 'text-light-primary dark:text-dark-primary',
    defaultIcon: 'info',
    defaultRole: 'status',
  },
  success: {
    container: 'bg-success-container text-on-success-container border border-success/30',
    iconColor: 'text-on-success-container',
    defaultIcon: 'check_circle',
    defaultRole: 'status',
  },
  warning: {
    container: 'bg-warning-container text-on-warning-container border border-warning/30',
    iconColor: 'text-on-warning-container',
    defaultIcon: 'warning',
    defaultRole: 'alert',
  },
  error: {
    container:
      'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error',
    iconColor: 'text-light-on-error-container dark:text-dark-on-error-container',
    defaultIcon: 'error',
    defaultRole: 'alert',
  },
}

export function AlertBanner({
  tone = 'info',
  title,
  message,
  children,
  icon,
  action = null,
  onDismiss,
  role,
  className = '',
}) {
  const style = TONE_STYLES[tone] || TONE_STYLES.info
  const resolvedIcon = icon || style.defaultIcon

  return (
    <div
      role={role || style.defaultRole}
      className={`p-gutter-md rounded-md flex items-start justify-between gap-gutter-sm ${style.container} ${className}`}
    >
      <div className="flex items-start gap-gutter-sm min-w-0">
        <span
          className={`material-symbols-outlined text-title-md shrink-0 ${style.iconColor}`}
          aria-hidden="true"
        >
          {resolvedIcon}
        </span>
        <div className="flex flex-col gap-gutter-xs min-w-0">
          {title ? <span className="font-label text-label-md">{title}</span> : null}
          {message ? <p className="font-body text-body-sm text-pretty">{message}</p> : null}
          {children}
        </div>
      </div>

      <div className="flex items-center gap-gutter-xs shrink-0">
        {action}
        {onDismiss ? (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="p-1 rounded hover:bg-light-surface/20 dark:hover:bg-dark-surface/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary"
          >
            <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
              close
            </span>
          </button>
        ) : null}
      </div>
    </div>
  )
}
