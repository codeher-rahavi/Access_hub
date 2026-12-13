import { useEffect, useId } from 'react'

const SIZE_CLASSES = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-2xl',
}

export function Modal({
  open = false,
  onClose,
  title,
  subtitle,
  size = 'md',
  footer = null,
  children,
  className = '',
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open || !onClose) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      onClick={(event) => {
        if (event.target === event.currentTarget && onClose) {
          onClose()
        }
      }}
      className="fixed inset-0 z-50 bg-light-on-surface/40 dark:bg-dark-on-surface/40 flex items-center justify-center p-gutter-md"
    >
      <div
        className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg ${sizeClass} w-full max-h-[90vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md ${className}`}
      >
        {(title || onClose) ? (
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs min-w-0">
              {title ? (
                <h2
                  id={titleId}
                  className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {subtitle}
                </p>
              ) : null}
            </div>

            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary shrink-0"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  close
                </span>
              </button>
            ) : null}
          </div>
        ) : null}

        {children}

        {footer ? (
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}
