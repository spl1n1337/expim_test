'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import {
  clearSession,
  getStoredUser,
  getToken,
  setSession,
  type AuthUser,
} from '@/lib/auth-storage'

type AuthContextValue = {
  user: AuthUser | null
  ready: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const token = getToken()
    const stored = getStoredUser()
    if (!token) {
      setUser(null)
      setReady(true)
      return
    }
    setUser(stored)
    void api
      .me()
      .then((me) => {
        setUser(me)
        setSession(token, me)
      })
      .catch(() => {
        clearSession()
        setUser(null)
      })
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    if (!ready) return
    const onLoginPage = pathname.startsWith('/login')
    if (!user && !onLoginPage) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`)
    }
    if (user && onLoginPage) {
      router.replace('/')
    }
  }, [ready, user, pathname, router])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password })
    setSession(res.token, res.user)
    setUser(res.user)
  }, [])

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
    router.replace('/login')
  }, [router])

  const value = useMemo(
    () => ({ user, ready, login, logout }),
    [user, ready, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
