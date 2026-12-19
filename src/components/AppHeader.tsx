import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronDown, KeyRound, LogOut, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'
import ChangePasswordModal from './ChangePasswordModal'
import ProfileModal from './ProfileModal'
import Avatar from './Avatar'
import { ROLE_META } from '../lib/roles'

export default function AppHeader({ subtitle, actions, dark = false }: { subtitle: string; actions?: ReactNode; dark?: boolean }) {
  const { username, fullName, role, logout } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  return (
    <header className={`sticky top-0 z-30 border-b backdrop-blur ${dark ? 'border-slate-800 bg-slate-900/95 text-white' : 'border-slate-200 bg-white/90'}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo size="md" theme={dark ? 'light' : 'dark'} subtitle={subtitle} />
        <div className="flex items-center gap-2">
          {actions}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm ${dark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <Avatar name={fullName ?? '?'} size="sm" />
              <span className="hidden text-left leading-tight md:block">
                <span className="block max-w-36 truncate text-sm font-semibold">{fullName}</span>
                <span className={`block text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{role && ROLE_META[role].label}</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 opacity-60 sm:block" />
            </button>
            {menuOpen && (
              <div role="menu" className="animate-pop-in absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-slate-700 shadow-xl">
                <div className="border-b border-slate-100 px-4 py-2.5">
                  <p className="truncate text-sm font-semibold">{fullName}</p>
                  <p className="truncate text-xs text-slate-400">@{username} · {role && ROLE_META[role].label}</p>
                </div>
                <button role="menuitem" onClick={() => { setMenuOpen(false); setProfileOpen(true) }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
                  <UserRound className="h-4 w-4 text-slate-400" /> Edit profile
                </button>
                <button role="menuitem" onClick={() => { setMenuOpen(false); setPwOpen(true) }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50">
                  <KeyRound className="h-4 w-4 text-slate-400" /> Change password
                </button>
                <button role="menuitem" onClick={() => { logout(); navigate('/login') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50">
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
      {profileOpen && <ProfileModal onClose={() => setProfileOpen(false)} />}
    </header>
  )
}
