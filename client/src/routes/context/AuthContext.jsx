import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContextInstance'
import {
  fetchCurrentUser,
  loginUserAccount,
  logoutUserAccount,
  refreshAuthSession,
} from '../services/authService'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [accessToken, setAccessToken] = useState(null)
  const [isAuthReady, setIsAuthReady] = useState(false)

  useEffect(() => {
    let active = true

    async function bootstrapSession() {
      const refreshed = await refreshAuthSession()
      if (!active) return

      if (refreshed.ok && refreshed.accessToken && refreshed.user) {
        setAccessToken(refreshed.accessToken)
        setUser(refreshed.user)
      } else {
        setAccessToken(null)
        setUser(null)
      }
      setIsAuthReady(true)
    }

    bootstrapSession()
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    const result = await loginUserAccount({ email, password, rememberMe })
    if (result.ok && result.accessToken && result.user) {
      setAccessToken(result.accessToken)
      setUser(result.user)
    }
    return result
  }, [])

  const refreshSession = useCallback(async () => {
    const refreshed = await refreshAuthSession()
    if (refreshed.ok && refreshed.accessToken && refreshed.user) {
      setAccessToken(refreshed.accessToken)
      setUser(refreshed.user)
      return refreshed
    }
    setAccessToken(null)
    setUser(null)
    return refreshed
  }, [])

  const reloadCurrentUser = useCallback(async () => {
    if (!accessToken) {
      return refreshSession()
    }
    const meResult = await fetchCurrentUser(accessToken)
    if (meResult.ok && meResult.user) {
      setUser(meResult.user)
      return meResult
    }
    if (meResult.status === 401) {
      return refreshSession()
    }
    return meResult
  }, [accessToken, refreshSession])

  const logout = useCallback(async () => {
    try {
      await logoutUserAccount()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user && accessToken),
      isAuthReady,
      login,
      logout,
      refreshSession,
      reloadCurrentUser,
      setUser,
    }),
    [
      user,
      accessToken,
      isAuthReady,
      login,
      logout,
      refreshSession,
      reloadCurrentUser,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
