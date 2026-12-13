export function SkeletonCard({ className = '' }) {
  return (
    <div
      className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-md shadow-card animate-pulse ${className}`}
    >
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="h-6 w-28 rounded-full bg-light-surface-container dark:bg-dark-surface-container" />
          <span className="h-6 w-24 rounded-full bg-light-surface-container dark:bg-dark-surface-container" />
        </div>
        <span className="h-5 w-3/4 rounded bg-light-surface-container dark:bg-dark-surface-container mt-gutter-xs" />
        <span className="h-4 w-1/2 rounded bg-light-surface-container dark:bg-dark-surface-container" />
        <span className="h-4 w-full rounded bg-light-surface-container dark:bg-dark-surface-container mt-gutter-xs" />
        <span className="h-4 w-5/6 rounded bg-light-surface-container dark:bg-dark-surface-container" />
      </div>

      <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <span className="h-6 w-32 rounded bg-light-surface-container dark:bg-dark-surface-container" />
          <span className="h-4 w-16 rounded bg-light-surface-container dark:bg-dark-surface-container" />
        </div>
        <span className="h-9 w-full rounded bg-light-surface-container dark:bg-dark-surface-container" />
      </div>
    </div>
  )
}
