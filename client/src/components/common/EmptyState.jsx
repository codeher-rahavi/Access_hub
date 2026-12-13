export function EmptyState({
  icon = 'search_off',
  title,
  description,
  action = null,
  dashed = false,
  className = '',
}) {
  return (
    <div
      className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border ${
        dashed
          ? 'border-dashed border-light-outline dark:border-dark-outline'
          : 'border-light-outline-variant dark:border-dark-outline-variant'
      } rounded-lg px-gutter-lg py-12 flex flex-col items-center text-center gap-gutter-md shadow-card ${className}`}
    >
      <span className="w-12 h-12 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center">
        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
          {icon}
        </span>
      </span>

      <div className="flex flex-col gap-gutter-xs max-w-md">
        {title ? (
          <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {title}
          </h3>
        ) : null}
        {description ? (
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            {description}
          </p>
        ) : null}
      </div>

      {action ? <div className="flex flex-wrap items-center justify-center gap-gutter-sm">{action}</div> : null}
    </div>
  )
}
