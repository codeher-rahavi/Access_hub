import { Link, Outlet } from 'react-router-dom'
import { ThemeToggle } from '../common/ThemeToggle'

export function AuthLayout({
  children,
  headerAction = null,
  brandTo = '/sign-in',
  subtitle = 'bitsathy.ac.in · Student Portal',
  footerNote = 'Protected by institutional email verification. Independent of university administration.',
}) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface">
      {/* Auth Header */}
      <header className="w-full border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
        <div className="max-w-[1380px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <Link
            to={brandTo}
            className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
          >
            <span className="w-9 h-9 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                school
              </span>
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface leading-none">
                AccessHub
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {subtitle}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <ThemeToggle />
            {headerAction}
          </div>
        </div>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex flex-col items-center justify-center px-gutter-md py-gutter-lg sm:py-gutter-xl gap-gutter-md">
        {children ?? <Outlet />}

        {footerNote ? (
          <p className="max-w-md text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            {footerNote}
          </p>
        ) : null}
      </main>
    </div>
  )
}
