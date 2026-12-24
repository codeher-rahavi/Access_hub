import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import { ThemeToggle } from '../common/ThemeToggle'

const MANAGER_SIDEBAR_ITEMS = [
  { to: '/manager/overview', label: 'Overview & Analytics', icon: 'dashboard' },
  { to: '/manager/users', label: 'User Management', icon: 'group' },
  { to: '/manager/resources', label: 'Resource Moderation', icon: 'inventory_2', badgeKey: 'resources' },
  { to: '/manager/disputes', label: 'Reports & Disputes', icon: 'gavel', badgeKey: 'disputes' },
  { to: '/manager/ratings', label: 'Rating Management', icon: 'star_half' },
  { to: '/manager/audit-log', label: 'Audit Log', icon: 'history' },
  { to: '/manager/settings', label: 'Manager Settings', icon: 'settings' },
]

const MANAGER_MOBILE_ITEMS = [
  { to: '/manager/overview', label: 'Overview', icon: 'dashboard' },
  { to: '/manager/resources', label: 'Moderation', icon: 'gavel' },
  { to: '/manager/audit-log', label: 'Audit Log', icon: 'history' },
  { to: '/manager/settings', label: 'Settings', icon: 'settings' },
]

function getManagerInitials(name) {
  if (typeof name !== 'string' || !name.trim()) return 'MG'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function ManagerLayout({
  children,
  manager: managerOverride,
  pendingResourcesCount = 0,
  openDisputesCount = 0,
}) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { showToast } = useToast()

  const manager = user
    ? {
        initials: getManagerInitials(user.fullName),
        name: user.fullName || 'Manager',
      }
    : managerOverride || { initials: 'MG', name: 'Manager' }

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleSignOut() {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await logout()
      showToast('Signed out successfully.', { tone: 'info' })
      navigate('/sign-in', { replace: true })
    } finally {
      setIsLoggingOut(false)
    }
  }

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileSidebarOpen])

  function getBadgeCount(badgeKey) {
    if (badgeKey === 'resources') return pendingResourcesCount
    if (badgeKey === 'disputes') return openDisputesCount
    return 0
  }

  function renderSidebarLinks(onNavigate) {
    return (
      <nav className="flex flex-col gap-gutter-xs">
        {MANAGER_SIDEBAR_ITEMS.map((item) => {
          const count = getBadgeCount(item.badgeKey)
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-sm rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  isActive
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-lowest hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`
              }
            >
              <span className="inline-flex items-center gap-gutter-sm min-w-0">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {count > 0 ? (
                <span
                  className={`px-gutter-xs rounded-full font-mono text-mono-sm tabular-nums ${
                    item.badgeKey === 'disputes'
                      ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </NavLink>
          )
        })}
      </nav>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface pb-24 lg:pb-0">
      {/* Distinct Manager Top Bar (Inverse Surface) */}
      <header className="sticky top-0 z-30 bg-light-inverse-surface dark:bg-dark-surface-container-low text-light-inverse-on-surface dark:text-dark-on-surface border-b border-light-outline dark:border-dark-outline-variant">
        <div className="max-w-[1380px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((prev) => !prev)}
              aria-expanded={mobileSidebarOpen}
              aria-controls="manager-mobile-drawer"
              aria-label="Toggle manager navigation"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-inverse-primary dark:focus-visible:ring-dark-primary"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                {mobileSidebarOpen ? 'close' : 'menu'}
              </span>
            </button>

            <Link
              to="/manager/overview"
              className="flex items-center gap-gutter-sm rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-inverse-primary dark:focus-visible:ring-dark-primary min-w-0"
            >
              <span className="w-9 h-9 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  admin_panel_settings
                </span>
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-lg leading-none">AccessHub</span>
                <span className="hidden sm:inline font-mono text-mono-sm text-light-inverse-primary dark:text-dark-primary truncate">
                  Manager Console · bitsathy.ac.in
                </span>
              </div>
            </Link>

            <span className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-label text-label-sm shrink-0">
              <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                shield_person
              </span>
              Authorized Manager
            </span>
          </div>

          <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
            <span className="hidden md:inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-light-inverse-primary dark:text-dark-primary">
              <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                history
              </span>
              Audit Log Active
            </span>

            <ThemeToggle className="bg-light-surface-container-highest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline" />

            <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm p-gutter-xs sm:pl-gutter-xs sm:pr-gutter-sm sm:py-gutter-xs rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface">
              <span className="w-7 h-7 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center font-label text-label-sm">
                {manager.initials}
              </span>
              <span className="hidden sm:inline font-label text-label-md">{manager.name}</span>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isLoggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-highest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline hover:text-light-error dark:hover:text-dark-error disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-inverse-primary dark:focus-visible:ring-dark-primary shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Drawer (< lg) */}
      {mobileSidebarOpen ? (
        <div
          id="manager-mobile-drawer"
          className="lg:hidden fixed inset-0 z-40 bg-light-on-surface/40 dark:bg-dark-on-surface/40 flex"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setMobileSidebarOpen(false)
            }
          }}
        >
          <aside
            aria-label="Manager mobile drawer navigation"
            className="w-72 max-w-[85vw] h-full bg-light-surface-container-low dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md overflow-y-auto"
          >
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Manager Console
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close manager navigation"
                  className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              {renderSidebarLinks(() => setMobileSidebarOpen(false))}
            </div>

            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Privacy &amp; Scope
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Managers review only evidence and metadata relevant to an active report or dispute.
              </p>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Manager Workspace Shell: Persistent Left Sidebar + Main */}
      <div className="flex-1 w-full max-w-[1380px] mx-auto px-gutter-md sm:px-gutter-lg pt-gutter-lg pb-24 lg:pb-gutter-lg grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-gutter-lg items-start">
        {/* Persistent Manager Sidebar (Desktop) */}
        <aside
          id="manager-sidebar"
          aria-label="Manager navigation"
          className="hidden lg:flex bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex-col gap-gutter-md"
        >
          {renderSidebarLinks(undefined)}

          <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Privacy &amp; Scope
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Managers review only evidence and metadata relevant to an active report or dispute.
            </p>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex flex-col gap-gutter-lg min-w-0">{children ?? <Outlet />}</main>
      </div>

      {/* Mobile Bottom Navigation (Manager Only) */}
      <nav
        aria-label="Manager mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-inverse-surface dark:bg-dark-primary-container text-light-inverse-on-surface dark:text-dark-on-primary-container border-t border-light-outline dark:border-dark-outline px-gutter-xs py-gutter-xs grid grid-cols-4 gap-gutter-xs"
      >
        {MANAGER_MOBILE_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-gutter-xs rounded transition-colors duration-state-change ease-state-change ${
                isActive
                  ? 'text-light-inverse-primary dark:text-dark-primary'
                  : 'text-light-inverse-on-surface/80 dark:text-dark-on-primary-container/80 hover:text-light-inverse-on-surface dark:hover:text-dark-on-primary-container'
              }`
            }
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {item.icon}
            </span>
            <span className="font-label text-label-sm">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
