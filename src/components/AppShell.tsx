import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronsUpDown, KeyRound, LogOut, Menu, UserRound, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { JEMonogram } from './Logo'
import Avatar from './Avatar'
import ChangePasswordModal from './ChangePasswordModal'
import ProfileModal from './ProfileModal'
import NotificationBell from './NotificationBell'
import { ROLE_META } from '../lib/roles'

export interface NavItem<T extends string> {
  id: T
  label: string
  icon: LucideIcon
  badge?: number
  section?: string
}

/**
 * App layout: a dark sidebar on large screens, a slide-in drawer on phones,
 * and a top bar with the page title, notifications and actions.
 */
export default function AppShell<T extends string>({
  nav, active, onNavigate, workspace, title, actions, children, notifications = true,
}: {
  nav: NavItem<T>[]
  active: T
  onNavigate: (id: T) => void
  /** Shown under the logo, e.g. the company name. */
  workspace: string
  title: string
  actions?: ReactNode
  children: ReactNode
  notifications?: boolean
}) {
  const [drawer, setDrawer] = useState(false)

  useEffect(() => {
    if (!drawer) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [drawer])

  const go = (id: T) => { onNavigate(id); setDrawer(false) }

  return (
    <div className="min-h-screen bg-slate-50 lg:pl-64">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">
        <Sidebar nav={nav} active={active} onNavigate={go} workspace={workspace} />
      </aside>

      {/* Drawer (mobile) */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
          <aside className="animate-slide-in-left absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <Sidebar nav={nav} active={active} onNavigate={go} workspace={workspace} onClose={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
        <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
          <button onClick={() => setDrawer(true)} className="btn-ghost -ml-1 p-2 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <h1 key={title} className="animate-fade-in min-w-0 flex-1 truncate text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
          <div className="flex items-center gap-1">
            {actions}
            {notifications && <NotificationBell />}
          </div>
        </div>
      </header>

      <main key={active} className="animate-page mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  )
}

function Sidebar<T extends string>({
  nav, active, onNavigate, workspace, onClose,
}: {
  nav: NavItem<T>[]
  active: T
  onNavigate: (id: T) => void
  workspace: string
  onClose?: () => void
}) {
  const sections = [...new Set(nav.map((n) => n.section ?? ''))]
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-300">
      <div className="flex items-center gap-3 px-5 pt-5 pb-6">
        <JEMonogram sizePx={36} />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex items-center gap-1.5 font-black tracking-tight text-white">
            JE <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-blue-300">TRACK</span>
          </p>
          <p className="truncate text-xs text-slate-400">{workspace}</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3">
        {sections.map((section) => (
          <div key={section}>
            {section && <p className="mb-1 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{section}</p>}
            <ul className="space-y-0.5">
              {nav.filter((n) => (n.section ?? '') === section).map(({ id, label, icon: Icon, badge }) => {
                const isActive = id === active
                return (
                  <li key={id}>
                    <button
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                        isActive ? 'bg-white/10 text-white shadow-inner shadow-white/5' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
                      }`}
                    >
                      <span className={`absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-blue-400 transition-all duration-300 ${isActive ? 'opacity-100' : 'scale-y-0 opacity-0'}`} />
                      <Icon className={`h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-blue-300' : ''}`} />
                      <span className="flex-1 text-left">{label}</span>
                      {!!badge && (
                        <span className="animate-bounce-in rounded-full bg-blue-500 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">{badge > 99 ? '99+' : badge}</span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <UserCard />
    </div>
  )
}

function UserCard() {
  const { username, fullName, role, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState<'profile' | 'password' | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div ref={ref} className="relative border-t border-white/5 p-3">
      {open && (
        <div role="menu" className="animate-pop-in absolute right-3 bottom-full left-3 mb-2 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-slate-700 shadow-2xl">
          <div className="border-b border-slate-100 px-4 py-2.5">
            <p className="truncate text-sm font-semibold">{fullName}</p>
            <p className="truncate text-xs text-slate-400">@{username}</p>
          </div>
          <button role="menuitem" onClick={() => { setOpen(false); setModal('profile') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
            <UserRound className="h-4 w-4 text-slate-400" /> Edit profile
          </button>
          <button role="menuitem" onClick={() => { setOpen(false); setModal('password') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
            <KeyRound className="h-4 w-4 text-slate-400" /> Change password
          </button>
          <button role="menuitem" onClick={() => { logout(); navigate('/login') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/5"
      >
        <Avatar name={fullName ?? '?'} size="md" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-semibold text-white">{fullName}</span>
          <span className="block truncate text-xs text-slate-400">{role && ROLE_META[role].label}</span>
        </span>
        <ChevronsUpDown className="h-4 w-4 text-slate-500" />
      </button>
      <ChangePasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
      {modal === 'profile' && <ProfileModal onClose={() => setModal(null)} />}
    </div>
  )
}
