import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AUTH_EXPIRED_EVENT, api, tokenStore } from '@/lib/api'
import { STAFF_ROLES } from '@/lib/constants'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading') // loading | authenticated | anonymous

  const signOutLocal = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setStatus('anonymous')
  }, [])

  useEffect(() => {
    let cancelled = false
    async function bootstrap() {
      if (!tokenStore.access && !tokenStore.refresh) {
        setStatus('anonymous')
        return
      }
      try {
        const { data } = await api.get('/auth/me')
        const me = data?.user || data
        if (cancelled) return
        if (!STAFF_ROLES.includes(me?.role)) {
          signOutLocal()
          return
        }
        setUser(me)
        setStatus('authenticated')
      } catch {
        if (!cancelled) signOutLocal()
      }
    }
    bootstrap()
    return () => {
      cancelled = true
    }
  }, [signOutLocal])

  useEffect(() => {
    function onExpired() {
      signOutLocal()
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
  }, [signOutLocal])

  const login = useCallback(async ({ email, password }) => {
    const { data } = await api.post('/auth/login', { email, password })
    const nextUser = data?.user
    if (!STAFF_ROLES.includes(nextUser?.role)) {
      // Non-staff accounts (customers) must never receive an admin session.
      throw new Error('This account does not have admin access. Use a staff, admin or superadmin login.')
    }
    if (nextUser.status === 'suspended') {
      throw new Error('This staff account is suspended. Contact a superadmin.')
    }
    tokenStore.set({ accessToken: data.accessToken, refreshToken: data.refreshToken })
    setUser(nextUser)
    setStatus('authenticated')
    return nextUser
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* token may already be invalid — clear locally regardless */
    }
    signOutLocal()
  }, [signOutLocal])

  const hasPermission = useCallback(
    (key) => {
      if (!key) return true
      if (!user) return false
      if (user.role === 'admin' || user.role === 'superadmin') return true
      return Array.isArray(user.permissions) && user.permissions.includes(key)
    },
    [user],
  )

  const hasEveryPermission = useCallback(
    (keys = []) => keys.every((key) => hasPermission(key)),
    [hasPermission],
  )

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      login,
      logout,
      hasPermission,
      hasEveryPermission,
      refreshUser: async () => {
        const { data } = await api.get('/auth/me')
        setUser(data?.user || data)
      },
    }),
    [user, status, login, logout, hasPermission, hasEveryPermission],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
