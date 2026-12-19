import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { Role } from '../api/client'

export const homeFor = (role: Role | null) => (role === 'SUPER_ADMIN' ? '/admin' : '/org')

export default function ProtectedRoute({ children, role }: { children: ReactNode; role: Role }) {
  const { isAuthenticated, role: userRole } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  // Signed in with the other role: send them to their own dashboard instead of a login loop.
  if (userRole !== role) return <Navigate to={homeFor(userRole)} replace />
  return <>{children}</>
}
