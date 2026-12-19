import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { login as apiLogin, type Role } from '../api/client'

interface Session {
  token: string
  role: Role
  orgName: string | null
  username: string
  expiresAt: string | null
}

interface AuthContextType {
  session: Session | null
  role: Role | null
  orgName: string | null
  username: string | null
  isAuthenticated: boolean
  /** Set when the user was signed out automatically (expired session). */
  expiredNotice: boolean
  login: (username: string, password: string) => Promise<Session>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | null>(null)
const KEYS = ['token', 'role', 'orgName', 'username', 'expiresAt'] as const

function readSession(): Session | null {
  const token = localStorage.getItem('token')
  const role = localStorage.getItem('role') as Role | null
  if (!token || !role) return null
  const expiresAt = localStorage.getItem('expiresAt')
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) return null
  return { token, role, orgName: localStorage.getItem('orgName'), username: localStorage.getItem('username') ?? '', expiresAt }
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(readSession)
  const [expiredNotice, setExpiredNotice] = useState(false)
  const queryClient = useQueryClient()

  const logout = useCallback(() => {
    KEYS.forEach((k) => localStorage.removeItem(k))
    // Drop cached data so the next account to sign in on this tab never sees the previous one's orders.
    queryClient.clear()
    setSession(null)
  }, [queryClient])

  const login = async (username: string, password: string) => {
    const data = await apiLogin(username, password)
    const s: Session = { token: data.token, role: data.role, orgName: data.orgName, username: data.username, expiresAt: data.expiresAt }
    localStorage.setItem('token', s.token)
    localStorage.setItem('role', s.role)
    localStorage.setItem('username', s.username)
    localStorage.setItem('expiresAt', s.expiresAt ?? '')
    if (s.orgName) localStorage.setItem('orgName', s.orgName)
    else localStorage.removeItem('orgName')
    setExpiredNotice(false)
    queryClient.clear()
    setSession(s)
    return s
  }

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
        isAuthenticated: !!session,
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
