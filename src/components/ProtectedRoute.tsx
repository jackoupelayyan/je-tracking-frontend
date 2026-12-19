import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../api/client'

export const homeFor = (role: Role | null) => (role === 'SUPER_ADMIN' ? '/admin' : '/org')

/** `ORG` admits any company employee (admin, dispatcher or driver). */
export default function ProtectedRoute({ children, role }: { children: ReactNode; role: 'ORG' | 'SUPER_ADMIN' }) {
  const { isAuthenticated, role: userRole } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  const allowed = role === 'SUPER_ADMIN' ? userRole === 'SUPER_ADMIN' : userRole !== 'SUPER_ADMIN'
  // Signed in with the other kind of account: send them to their own dashboard instead of a login loop.
  if (!allowed) return <Navigate to={homeFor(userRole)} replace />
  return <>{children}</>
}
