import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Check, Eye, EyeOff, Lock, Search, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../api/client'
import { JEMonogram } from '../components/Logo'
import { homeFor } from '../components/ProtectedRoute'
import RunawayButton, { type RunawayPhase } from '../components/RunawayButton'

// The app's existing rules (same as when accounts are created). They only check the format —
// they never reveal whether an account or password is correct.
const USERNAME_RULE = /^[a-zA-Z0-9_.-]{3,40}$/
const PASSWORD_MIN = 8

const MINT = '#4DE3B8'

export default function LoginPage() {
  const { login, isAuthenticated, role, expiredNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  // Password managers / browser autofill may fill fields without exposing the value yet: count them as filled.
  const [autofilled, setAutofilled] = useState({ username: false, password: false })
  const [error, setError] = useState('')
  const [phase, setPhase] = useState<RunawayPhase>('idle')
  const [failed, setFailed] = useState(false)          // after a failed login the button never runs again
  const [shakeKey, setShakeKey] = useState(0)
  const [highlight, setHighlight] = useState(false)    // show which field needs attention
  const userRef = useRef<HTMLInputElement>(null)
  const pwRef = useRef<HTMLInputElement>(null)

  const from = (location.state as { from?: string } | null)?.from

  const userOk = autofilled.username || USERNAME_RULE.test(username.trim())
  const pwOk = autofilled.password || password.length >= PASSWORD_MIN
  const validCount = ((userOk ? 1 : 0) + (pwOk ? 1 : 0)) as 0 | 1 | 2

  // Pick up values the browser filled in without telling React (checked a few times while the page settles,
  // and whenever the pointer or keyboard is used — browsers reveal autofilled passwords after an interaction).
  useEffect(() => {
    const sync = () => {
      const u = userRef.current?.value ?? '', p = pwRef.current?.value ?? ''
      setUsername((v) => (v === u ? v : u))
      setPassword((v) => (v === p ? v : p))
    }
    const timers = [300, 900, 2000].map((ms) => setTimeout(sync, ms))
    window.addEventListener('pointerdown', sync, true)
    window.addEventListener('keydown', sync, true)
    return () => { timers.forEach(clearTimeout); window.removeEventListener('pointerdown', sync, true); window.removeEventListener('keydown', sync, true) }
  }, [])

  if (isAuthenticated && phase === 'idle') return <Navigate to={homeFor(role)} replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (phase !== 'idle') return
    // Read the real values (autofill may not have reached React state).
    const u = (userRef.current?.value ?? username).trim()
    const p = pwRef.current?.value ?? password
    setError('')
    setPhase('submitting')
    try {
      const s = await login(u, p)
      setPhase('success')
      const home = homeFor(s.role)
      navigate(from && from.startsWith(home) ? from : home, { replace: true })
    } catch (err) {
      setError(errorMessage(err, 'Invalid username or password.'))
      setPhase('idle')
      setFailed(true)
      setShakeKey((k) => k + 1)
    }
  }

  const showMissing = () => {
    setHighlight(true)
    ;(!userOk ? userRef : pwRef).current?.focus({ preventScroll: true })
  }

  const hint =
    phase === 'submitting' ? 'Signing you in…'
    : phase === 'success' ? 'Signed in'
    : error ? 'Check your details and try again.'
    : highlight && validCount < 2 ? 'Check the highlighted field.'
    : validCount === 2 ? 'Got it. Go ahead.'
    : validCount === 1 ? "One more. It's slowing down."
    : 'Fill both fields to catch it'

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden p-4" style={{ background: '#020807' }}>
      <div aria-hidden="true" className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(closest-side, rgba(45,190,170,.32), rgba(45,190,170,.08) 55%, transparent)', filter: 'blur(20px)' }} />

      <div className="animate-pop-in relative w-full max-w-[400px] sm:max-w-[540px]">
        <div className="mb-7 text-center">
          <div className="mb-4 inline-flex rounded-3xl p-2" style={{ background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.07)' }}>
            <JEMonogram sizePx={60} />
          </div>
          <h1 className="text-3xl font-black tracking-tight" style={{ color: '#EAF5F2' }}>Welcome back</h1>
          <p className="mt-1 text-sm" style={{ color: '#8FA8A2' }}>Sign in to the JE staff portal</p>
        </div>

        <form onSubmit={handleSubmit} noValidate={false} className="space-y-5 p-7"
          style={{
            borderRadius: 22, border: '1px solid rgba(255,255,255,.07)',
            background: 'linear-gradient(165deg, #121d1a 0%, #0c1513 55%, #0a1110 100%)',
            boxShadow: '0 30px 60px -20px rgba(0,0,0,.85), 0 0 0 1px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.05)',
          }}>
          {expiredNotice && !error && (
            <p role="status" className="rounded-[10px] px-3 py-2.5 text-sm" style={{ background: 'rgba(255,193,94,.1)', color: '#FFD58A', border: '1px solid rgba(255,193,94,.25)' }}>
              Your session ended. Please sign in again.
            </p>
          )}
          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-[10px] px-3 py-2.5 text-sm" style={{ background: 'rgba(255,92,122,.1)', color: '#FF9DB0', border: '1px solid rgba(255,92,122,.28)' }}>
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
            </p>
          )}

          <MintField
            id="username" label="Username" icon={<User className="h-4 w-4" />} inputRef={userRef}
            value={username} valid={userOk} needsAttention={highlight && !userOk}
            message="Enter your username: 3–40 letters, digits, . _ or -"
            onValue={(v) => { setUsername(v); setAutofilled((a) => ({ ...a, username: false })) }}
            onAutofill={() => setAutofilled((a) => ({ ...a, username: true }))}
            autoComplete="username" placeholder="your-username" autoFocus required
          />
          <MintField
            id="password" label="Password" icon={<Lock className="h-4 w-4" />} inputRef={pwRef}
            value={password} valid={pwOk} needsAttention={highlight && !pwOk}
            message={`Enter your password: at least ${PASSWORD_MIN} characters`}
            onValue={(v) => { setPassword(v); setAutofilled((a) => ({ ...a, password: false })) }}
            onAutofill={() => setAutofilled((a) => ({ ...a, password: true }))}
            type={showPw ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" required
            trailing={
              <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw}
                className="rounded-md p-1.5 transition hover:text-white" style={{ color: '#7F9893' }}>
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <div className="pt-1">
            <RunawayButton
              validCount={validCount}
              phase={phase}
              tamed={failed || highlight}
              shakeKey={shakeKey}
              onDodgeLimit={showMissing}
              onBlocked={showMissing}
            >
              Log in
            </RunawayButton>
            <CrossfadeHint text={hint} />
          </div>
        </form>

        <Link to="/track" className="mt-6 flex items-center justify-center gap-2 text-sm transition hover:text-white" style={{ color: '#7F9893' }}>
          <Search className="h-4 w-4" /> Track a package instead
        </Link>
      </div>
    </div>
  )
}

function MintField({ id, label, icon, inputRef, value, valid, needsAttention, message, onValue, onAutofill, trailing, ...input }: {
  id: string
  label: string
  icon: ReactNode
  inputRef: React.RefObject<HTMLInputElement | null>
  value: string
  valid: boolean
  needsAttention: boolean
  message: string
  onValue: (v: string) => void
  onAutofill: () => void
  trailing?: ReactNode
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'id'>) {
  const [focused, setFocused] = useState(false)
  const msgId = `${id}-msg`
  const border = needsAttention ? 'rgba(255,193,94,.75)' : focused ? MINT : 'rgba(255,255,255,.08)'
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium" style={{ color: '#B9CCC7' }}>{label}</label>
      <div className="relative rounded-[10px] transition-[border-color,box-shadow] duration-200"
        style={{
          background: '#081110', border: `1px solid ${border}`,
          boxShadow: focused ? '0 0 0 3px rgba(77,227,184,.16), 0 0 18px -4px rgba(77,227,184,.35)' : needsAttention ? '0 0 0 3px rgba(255,193,94,.14)' : 'none',
        }}>
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2" style={{ color: focused ? MINT : '#6F8A84' }} aria-hidden="true">{icon}</span>
        <input
          ref={inputRef}
          id={id}
          name={id}
          // Uncontrolled on purpose: React never writes the value back, so a value filled by the browser or a
          // password manager without an input event can't be wiped by a re-render. State just mirrors it.
          defaultValue={value}
          onChange={(e) => onValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onAnimationStart={(e) => { if (e.animationName === 'je-autofill') onAutofill() }}
          aria-invalid={needsAttention || undefined}
          aria-describedby={needsAttention ? msgId : undefined}
          className="je-mint-input w-full rounded-[10px] bg-transparent py-3 pr-16 pl-10 text-[15px] outline-none placeholder:text-[#4E6560]"
          style={{ color: '#E6F2EF' }}
          {...input}
        />
        <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {valid && <span className="je-pop flex h-5 w-5 items-center justify-center rounded-full" style={{ background: 'rgba(77,227,184,.16)', color: MINT }} aria-hidden="true"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
          {trailing}
        </span>
      </div>
      {needsAttention && <p id={msgId} className="mt-1.5 text-xs font-medium" style={{ color: '#FFD58A' }}>{message}</p>}
    </div>
  )
}

/** Hint under the button: cross-fades in 200ms and is announced to screen readers. */
function CrossfadeHint({ text }: { text: string }) {
  const [shown, setShown] = useState({ current: text, previous: '' })
  if (shown.current !== text) setShown({ current: text, previous: shown.current })
  return (
    <p className="relative mt-3 h-5 text-center text-[13px]" style={{ color: '#8FA8A2' }}>
      <span className="sr-only" aria-live="polite">{text}</span>
      {shown.previous && <span key={`p-${shown.previous}`} aria-hidden="true" className="je-fade-out absolute inset-0">{shown.previous}</span>}
      <span key={`c-${shown.current}`} aria-hidden="true" className="je-fade-in absolute inset-0" style={{ color: text === 'Got it. Go ahead.' || text === 'Signed in' ? MINT : undefined }}>{shown.current}</span>
    </p>
  )
}
