import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Search, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api/client'
import { JEMonogram } from '../components/Logo'
import { ErrorBanner } from '../components/ui'
import { homeFor } from '../components/ProtectedRoute'

export default function LoginPage() {
  const { login, isAuthenticated, role, expiredNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const from = (location.state as { from?: string } | null)?.from

  if (isAuthenticated && !loading) return <Navigate to={homeFor(role)} replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const s = await login(username.trim(), password)
      const home = homeFor(s.role)
      navigate(from && from.startsWith(home) ? from : home, { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Invalid username or password.'))
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-4">
      <div className="pointer-events-none absolute -top-40 -left-40 h-[500px] w-[500px] animate-pulse rounded-full bg-blue-600/30 blur-3xl [animation-duration:6s]" />
      <div className="pointer-events-none absolute -right-40 -bottom-40 h-[500px] w-[500px] animate-pulse rounded-full bg-emerald-500/20 blur-3xl [animation-duration:8s]" />

      <div className="animate-pop-in relative w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex rounded-3xl border border-white/15 bg-white/10 p-2 shadow-2xl backdrop-blur-md">
            <JEMonogram sizePx={64} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-400">Sign in to the JE staff portal</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl bg-white p-7 shadow-2xl">
          {expiredNotice && !error && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Your session ended. Please sign in again.</div>
          )}
          {error && <ErrorBanner message={error} />}

          <div>
            <label className="label" htmlFor="username">Username</label>
            <div className="relative">
              <User className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input id="username" className="input py-3 pl-10" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="your-username" autoComplete="username" autoFocus required />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <Lock className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPw ? 'text' : 'password'}
                className="input py-3 pr-11 pl-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
              <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-600">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <Link to="/track" className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white">
          <Search className="h-4 w-4" /> Track a package instead
        </Link>
      </div>
    </div>
  )
}
