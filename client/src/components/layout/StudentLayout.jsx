import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import { ThemeToggle } from '../common/ThemeToggle'

const STUDENT_NAV_ITEMS = [
  { to: '/discover', label: 'Discover', mobileLabel: 'Discover', mobileIcon: 'explore' },
  { to: '/my-loans', label: 'My Loans', mobileLabel: 'Loans', mobileIcon: 'menu_book' },
  { to: '/messages', label: 'Messages', mobileLabel: 'Messages', mobileIcon: 'chat', showBadge: true },
  {
    to: '/ai-tutor',
    label: 'AI Tutor',
    mobileLabel: 'AI Tutor',
    mobileIcon: 'auto_awesome',
    desktopIcon: 'auto_awesome',
  },
  { to: '/analytics', label: 'Analytics', mobileLabel: 'Analytics', mobileIcon: 'bar_chart' },
]

const DEFAULT_STUDENT = { initials: 'ST', name: 'Student', rating: null }
const EMPTY_NOTIFICATIONS = []

function getInitials(fullName) {
  if (typeof fullName !== 'string' || !fullName.trim()) return 'ST'
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function StudentLayout({
  children,
  student: studentOverride,
  unreadMessagesCount = 0,
  notifications: initialNotifications = EMPTY_NOTIFICATIONS,
  onMarkAllRead,
}) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { showToast } = useToast()

  const student =
    studentOverride ||
    (user
      ? {
          initials: getInitials(user.fullName),
          name: user.fullName || 'Student',
          rating: user.rating ?? null,
        }
      : DEFAULT_STUDENT)

  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [locallyReadIds, setLocallyReadIds] = useState([])
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const popoverWrapperRef = useRef(null)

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

  const notifications = initialNotifications.map((item) =>
    locallyReadIds.includes(item.id) ? { ...item, read: true } : item,
  )

  useEffect(() => {
    if (!notificationsOpen) return undefined

    function handleClickOutside(event) {
      if (popoverWrapperRef.current && !popoverWrapperRef.current.contains(event.target)) {
        setNotificationsOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [notificationsOpen])

  const unreadCount = notifications.filter((item) => !item.read).length

  function handleMarkAllRead() {
    setLocallyReadIds(initialNotifications.map((item) => item.id))
    if (onMarkAllRead) {
      onMarkAllRead()
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface">
      {/* Top App Shell Header */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="max-w-[1380px] mx-auto px-gutter-md sm:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm lg:gap-gutter-md">
          {/* Brand & Institutional Verification */}
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
            <Link
              to="/discover"
              className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded shrink-0"
            >
              <span className="w-9 h-9 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  school
                </span>
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface leading-none">
                  AccessHub
                </span>
                <span className="hidden xl:inline font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  bitsathy.ac.in
                </span>
              </div>
            </Link>

            {/* Primary Navigation */}
            <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xs ml-gutter-sm lg:ml-gutter-md">
              {STUDENT_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `shrink-0 inline-flex items-center gap-gutter-xs px-gutter-sm lg:px-gutter-md py-gutter-sm rounded-md font-label text-label-md lg:text-label-lg transition-colors duration-state-change ease-state-change ${
                      isActive
                        ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`
                  }
                >
                  {item.desktopIcon ? (
                    <span
                      className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary"
                      aria-hidden="true"
                    >
                      {item.desktopIcon}
                    </span>
                  ) : null}
                  <span>{item.label}</span>
                  {item.showBadge && unreadMessagesCount > 0 ? (
                    <span className="px-gutter-xs rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-mono text-mono-sm tabular-nums">
                      {unreadMessagesCount}
                    </span>
                  ) : null}
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Global Actions */}
          <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
            <Link
              to="/share"
              aria-label="Share Resource"
              className="shrink-0 inline-flex items-center justify-center gap-gutter-sm w-9 h-9 lg:w-auto lg:h-auto lg:px-gutter-md lg:py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-hover dark:hover:bg-dark-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                upload_file
              </span>
              <span className="hidden lg:inline font-label text-label-lg">Share Resource</span>
            </Link>

            {/* Notifications Bell & Popover */}
            <div ref={popoverWrapperRef} className="relative">
              <button
                id="notifications-btn"
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-expanded={notificationsOpen}
                aria-controls="notifications-popover"
                aria-label={`Notifications and return reminders (${unreadCount} unread)`}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  notifications
                </span>
                {unreadCount > 0 ? (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary"
                    aria-hidden="true"
                  />
                ) : null}
              </button>

              {notificationsOpen ? (
                <div
                  id="notifications-popover"
                  role="region"
                  aria-label="Notifications"
                  className="absolute right-0 mt-gutter-sm w-[calc(100vw-2rem)] max-w-sm sm:w-96 z-40 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg shadow-lg overflow-hidden"
                >
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Notifications
                      </span>
                      <span
                        className={`px-gutter-xs rounded-full font-mono text-mono-sm tabular-nums ${
                          unreadCount > 0
                            ? 'bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary'
                            : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {unreadCount} unread
                      </span>
                    </div>

                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>

                  {notifications.length > 0 ? (
                    <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant max-h-72 overflow-y-auto">
                      {notifications.map((notif) => (
                        <li
                          key={notif.id}
                          className={`p-gutter-md flex items-start gap-gutter-sm ${
                            notif.read
                              ? ''
                              : 'bg-light-surface-container-low dark:bg-dark-surface-container-low'
                          }`}
                        >
                          {!notif.read ? (
                            <span
                              className="mt-1.5 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary shrink-0"
                              aria-hidden="true"
                            />
                          ) : null}
                          <div className="flex flex-col gap-gutter-xs flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-gutter-xs">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {notif.title}
                              </span>
                              {notif.time ? (
                                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                                  {notif.time}
                                </span>
                              ) : null}
                            </div>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                              {notif.body}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="p-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
                      <span className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center">
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          notifications_off
                        </span>
                      </span>
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                        No notifications yet
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        You&apos;re all caught up on return reminders and borrow updates.
                      </p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <ThemeToggle />

            {/* Student Profile Pill */}
            <Link
              to="/profile"
              aria-label={`Student profile ${student.name}`}
              className="flex items-center gap-gutter-xs lg:gap-gutter-sm p-gutter-xs lg:pl-gutter-xs lg:pr-gutter-sm lg:py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="w-7 h-7 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-sm">
                {student.initials}
              </span>
              <span className="hidden lg:inline font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {student.name}
              </span>
              {student.rating ? (
                <span className="hidden xl:inline font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {student.rating} ★
                </span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isLoggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:text-light-error dark:hover:text-dark-error hover:border-light-error dark:hover:border-dark-error disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1380px] mx-auto px-gutter-md sm:px-gutter-lg pt-gutter-lg pb-24 md:pb-gutter-xl flex flex-col gap-gutter-lg">
        {children ?? <Outlet />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-5"
      >
        {STUDENT_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center py-gutter-xs min-h-[56px] font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                isActive
                  ? 'text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`
            }
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {item.mobileIcon}
            </span>
            <span>{item.mobileLabel}</span>
            {item.showBadge && unreadMessagesCount > 0 ? (
              <span className="absolute top-1.5 right-3 px-1 rounded-full bg-light-secondary dark:bg-dark-secondary text-light-on-secondary dark:text-dark-on-secondary font-mono text-mono-sm tabular-nums">
                {unreadMessagesCount}
              </span>
            ) : null}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
