import { useTheme } from '../../routes/hooks/useTheme'

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <button
      id="theme-toggle-btn"
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`shrink-0 inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-state-change ease-state-change ${className}`}
    >
      <span
        id="theme-toggle-icon"
        className="material-symbols-outlined text-title-lg"
        aria-hidden="true"
      >
        {isDark ? 'light_mode' : 'dark_mode'}
      </span>
    </button>
  )
}
