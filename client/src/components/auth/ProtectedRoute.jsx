import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../routes/hooks/useAuth'

export function ProtectedRoute({ allowedRoles }) {
  const { isAuthReady, isAuthenticated, user } = useAuth()
  const location = useLocation()

  if (!isAuthReady) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center bg-light-surface dark:bg-dark-surface px-gutter-md"
      >
        <div className="flex flex-col items-center gap-gutter-sm text-center">
          <span className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              school
            </span>
          </span>
          <p className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Checking your AccessHub session...
          </p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/sign-in" state={{ from: location }} replace />
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === 'manager' ? '/manager/overview' : '/discover'
    return <Navigate to={fallbackPath} replace />
  }

  return <Outlet />
}
