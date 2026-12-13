const TONE_CLASSES = {
  neutral:
    'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant',
  primary:
    'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container',
  secondary:
    'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container',
  tertiary:
    'bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container',
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error:
    'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container',
}

export function StatusChip({
  children,
  tone = 'neutral',
  icon,
  mono = false,
  className = '',
}) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.neutral

  return (
    <span
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full whitespace-nowrap ${
        mono ? 'font-mono text-mono-sm tabular-nums' : 'font-label text-label-sm'
      } ${toneClass} ${className}`}
    >
      {icon ? (
        <span className="material-symbols-outlined text-label-md shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </span>
  )
}

export function Badge(props) {
  return <StatusChip {...props} />
}
