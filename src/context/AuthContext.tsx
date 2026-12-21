import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getMe, login as apiLogin, type Feature, type Role } from '../api/client'
import { resetIntro } from '../components/IntroSplash'

interface Session {
  token: string
  role: Role
  orgName: string | null
  username: string
  fullName: string
  expiresAt: string | null
  /** Features the super admin switched on for the company. */
  features: Feature[]
}

interface AuthContextType {
  session: Session | null
  role: Role | null
  orgName: string | null
  username: string | null
  fullName: string | null
  isAuthenticated: boolean
  /** Re-reads name, role and company from the server (after a profile edit, or a role change by an admin). */
  refresh: () => Promise<void>
  hasFeature: (f: Feature) => boolean
  /** Set when the user was signed out automatically (expired session). */
  expiredNotice: boolean
  login: (username: string, password: string) => Promise<Session>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)
const KEYS = ['token', 'role', 'orgName', 'username', 'fullName', 'expiresAt', 'features'] as const

function readFeatures(): Feature[] {
  try { return JSON.parse(localStorage.getItem('features') ?? 'null') ?? [] } catch { return [] }
}

function readSession(): Session | null {
  const token = localStorage.getItem('token')
  const role = localStorage.getItem('role') as Role | null
  // 'ORG' was the single company role before employee accounts; such sessions must sign in again.
  if (!token || !role || role === ('ORG' as Role)) return null
  const expiresAt = localStorage.getItem('expiresAt')
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) return null
  return { token, role, orgName: localStorage.getItem('orgName'), username: localStorage.getItem('username') ?? '', fullName: localStorage.getItem('fullName') ?? '', expiresAt, features: readFeatures() }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(readSession)
  const [expiredNotice, setExpiredNotice] = useState(false)
  const queryClient = useQueryClient()

  const logout = useCallback(() => {
    KEYS.forEach((k) => localStorage.removeItem(k))
    resetIntro()
    // Drop cached data so the next account to sign in on this tab never sees the previous one's orders.
    queryClient.clear()
    setSession(null)
  }, [queryClient])

  const login = async (username: string, password: string) => {
    const data = await apiLogin(username, password)
    const s: Session = { token: data.token, role: data.role, orgName: data.orgName, username: data.username, fullName: data.fullName, expiresAt: data.expiresAt, features: [] }
    localStorage.setItem('token', s.token)
    localStorage.setItem('role', s.role)
    localStorage.setItem('username', s.username)
    localStorage.setItem('fullName', s.fullName)
    localStorage.setItem('expiresAt', s.expiresAt ?? '')
    if (s.orgName) localStorage.setItem('orgName', s.orgName)
    else localStorage.removeItem('orgName')
    // Load the company's switched-on features before the dashboard first renders.
    try {
      const me = await getMe()
      s.features = me.features
      localStorage.setItem('features', JSON.stringify(me.features))
    } catch { /* refreshed again later */ }
    setExpiredNotice(false)
    queryClient.clear()
    resetIntro() // play the brand intro on entering the app
    setSession(s)
    return s
  }

  const refresh = useCallback(async () => {
    const me = await getMe()
    localStorage.setItem('role', me.role)
    localStorage.setItem('fullName', me.fullName)
    localStorage.setItem('features', JSON.stringify(me.features))
    if (me.orgName) localStorage.setItem('orgName', me.orgName)
    else localStorage.removeItem('orgName')
    setSession((s) => (s ? { ...s, role: me.role, fullName: me.fullName, orgName: me.orgName, features: me.features } : s))
  }, [])

  // Pick up changes made by an admin since this tab signed in (role, name, company).
  const hasSession = !!session
  useEffect(() => {
    if (hasSession) refresh().catch(() => {})
  }, [hasSession, refresh])

  // The API client fires this on any 401.
  useEffect(() => {
    const onExpired = () => {
      setExpiredNotice(true)
      logout()
    }
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [logout])

  // Sign out on the dot when the token expires, even if the tab sits idle.
  useEffect(() => {
    if (!session?.expiresAt) return
    const ms = new Date(session.expiresAt).getTime() - Date.now()
    if (ms > 2 ** 31 - 1) return
    const t = setTimeout(() => window.dispatchEvent(new Event('auth:expired')), Math.max(0, ms))
    return () => clearTimeout(t)
  }, [session?.expiresAt])

  return (
    <AuthContext.Provider
      value={{
        session,
        role: session?.role ?? null,
        orgName: session?.orgName ?? null,
        username: session?.username ?? null,
        fullName: session?.fullName || session?.username || null,
        isAuthenticated: !!session,
        refresh,
        hasFeature: (f: Feature) => !!session?.features.includes(f),
        expiredNotice,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
