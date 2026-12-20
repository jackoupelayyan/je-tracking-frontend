import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, Check, ChevronsLeft, ChevronsRight, ChevronsUpDown, KeyRound, LogOut, Menu, Palette, PanelLeftClose, PanelLeftOpen, Search, UserRound, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme, THEMES } from '../lib/theme'
import { gsap, prefersReducedMotion } from '../lib/motion'
import { JEMonogram } from './Logo'
import Avatar from './Avatar'
import ChangePasswordModal from './ChangePasswordModal'
import ProfileModal from './ProfileModal'
import NotificationBell from './NotificationBell'
import GlowBackground from './GlowBackground'
import IntroSplash, { shouldPlayIntro } from './IntroSplash'
import { ROLE_META } from '../lib/roles'

export interface NavItem<T extends string> {
  id: T
  label: string
  icon: LucideIcon
  badge?: number
  section?: string
}

export const RANGES = [7, 14, 30] as const

/** Desktop sidebar: full, a slim icon rail, or hidden. Remembered per browser. */
export type SidebarMode = 'expanded' | 'collapsed' | 'hidden'
const SIDEBAR_KEY = 'je-sidebar'
const readSidebar = (): SidebarMode => {
  const v = localStorage.getItem(SIDEBAR_KEY)
  return v === 'collapsed' || v === 'hidden' ? v : 'expanded'
}
const PAD: Record<SidebarMode, string> = { expanded: 'lg:pl-[276px]', collapsed: 'lg:pl-[104px]', hidden: 'lg:pl-6' }
export type Range = (typeof RANGES)[number]

/**
 * App layout: floating glass sidebar (slide-out drawer on phones), top bar, drifting glow background.
 */
export default function AppShell<T extends string>({
  nav, active, onNavigate, workspace, title, subtitle, range, onRange, onSearch, actions, children, notifications = true,
}: {
  nav: NavItem<T>[]
  active: T
  onNavigate: (id: T) => void
  workspace: string
  title: string
  subtitle?: ReactNode
  /** Date filter in the top bar (only on pages that use it). */
  range?: Range
  onRange?: (r: Range) => void
  /** Sidebar search: called with the text when the user presses Enter. */
  onSearch?: (q: string) => void
  actions?: ReactNode
  children: ReactNode
  notifications?: boolean
}) {
  const [drawer, setDrawer] = useState(false)
  const [sidebar, setSidebarState] = useState<SidebarMode>(readSidebar)
  const setSidebar = (m: SidebarMode) => { setSidebarState(m); localStorage.setItem(SIDEBAR_KEY, m) }
  // Ctrl/⌘+B: switch between full and slim (shows it again if hidden).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setSidebarState((m) => { const next = m === 'expanded' ? 'collapsed' : 'expanded'; localStorage.setItem(SIDEBAR_KEY, next); return next })
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  // Brand intro on entering the app; the page mounts as the intro exits, so it rises in behind the logo.
  const [intro, setIntro] = useState(shouldPlayIntro)
  const [contentReady, setContentReady] = useState(() => !intro)
  const drawerRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!drawer) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer()
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  })

  useLayoutEffect(() => {
    if (!drawer || !drawerRef.current) return
    if (prefersReducedMotion()) return
    gsap.fromTo(drawerRef.current, { xPercent: -105 }, { xPercent: 0, duration: 0.45, ease: 'power3.out' })
    gsap.fromTo(backdropRef.current, { opacity: 0 }, { opacity: 1, duration: 0.3 })
  }, [drawer])

  const closeDrawer = () => {
    if (!drawerRef.current || prefersReducedMotion()) return setDrawer(false)
    gsap.to(backdropRef.current, { opacity: 0, duration: 0.25 })
    gsap.to(drawerRef.current, { xPercent: -105, duration: 0.3, ease: 'power3.in', onComplete: () => setDrawer(false) })
  }

  // Title swaps with a short fade/rise.
  useLayoutEffect(() => {
    if (!titleRef.current || prefersReducedMotion()) return
    gsap.fromTo(titleRef.current, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', delay: 0.15 })
  }, [title])

  const go = (id: T) => { onNavigate(id); if (drawer) closeDrawer() }
  const spot = Math.max(0, nav.findIndex((n) => n.id === active))

  return (
    <div className="relative min-h-screen">
      <GlowBackground spot={spot} />

      <aside
        inert={sidebar === 'hidden'}
        aria-hidden={sidebar === 'hidden' || undefined}
        className={`fixed top-3.5 bottom-3.5 left-3.5 z-40 hidden transition-[width,transform,opacity] duration-500 ease-[cubic-bezier(.16,1,.3,1)] lg:block ${
          sidebar === 'collapsed' ? 'w-[76px]' : 'w-[248px]'} ${sidebar === 'hidden' ? 'pointer-events-none -translate-x-[115%] opacity-0' : ''}`}
      >
        <Sidebar nav={nav} active={active} onNavigate={go} workspace={workspace} onSearch={onSearch}
          collapsed={sidebar === 'collapsed'}
          onCollapse={() => setSidebar('collapsed')}
          onExpand={() => setSidebar('expanded')}
          onHide={() => setSidebar('hidden')} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div ref={backdropRef} className="absolute inset-0 bg-[rgba(3,5,14,.6)] backdrop-blur-[2px]" onClick={closeDrawer} />
          <div ref={drawerRef} className="absolute top-2 bottom-2 left-2 w-[280px] max-w-[85vw]">
            <Sidebar nav={nav} active={active} onNavigate={go} workspace={workspace} onSearch={(q) => { onSearch?.(q); closeDrawer() }} onClose={closeDrawer} />
          </div>
        </div>
      )}

      <div className={`relative z-10 transition-[padding] duration-500 ease-[cubic-bezier(.16,1,.3,1)] ${PAD[sidebar]}`}>
        <header className="sticky top-0 z-30 px-4 pt-3.5 sm:px-6 lg:pr-6 lg:pl-0">
          <div className="flex min-h-[64px] items-center gap-3">
            <button onClick={() => setDrawer(true)} className="glass flex h-10 w-10 items-center justify-center lg:hidden" aria-label="Open menu">
              <Menu className="h-5 w-5 text-slate-700" />
            </button>
            {sidebar === 'hidden' && (
              <button onClick={() => setSidebar('expanded')} className="glass animate-pop-in hidden h-10 w-10 items-center justify-center text-slate-500 hover:text-slate-900 lg:flex"
                aria-label="Show sidebar" title="Show sidebar (Ctrl+B)">
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              </button>
            )}
            <div ref={titleRef} className="min-w-0 flex-1">
              <h1 className="truncate text-[19px] font-semibold tracking-tight text-slate-900 sm:text-[26px]">{title}</h1>
              {subtitle && <p className="truncate text-[13px] text-slate-400">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-2">
              {range && onRange && <RangePicker value={range} onChange={onRange} />}
              {actions}
              <div className="hidden sm:block"><ThemeSwitcher /></div>
              {notifications && <div className="glass flex h-10 w-10 items-center justify-center"><NotificationBell /></div>}
              <UserMenu compact />
            </div>
          </div>
        </header>

        <main className="px-4 pt-4 pb-10 sm:px-6 lg:pr-6 lg:pl-0">{contentReady && children}</main>
      </div>
      {intro && <IntroSplash onReveal={() => setContentReady(true)} onDone={() => setIntro(false)} />}
    </div>
  )
}

function Sidebar<T extends string>({ nav, active, onNavigate, workspace, onSearch, onClose, collapsed = false, onCollapse, onExpand, onHide }: {
  nav: NavItem<T>[]
  active: T
  onNavigate: (id: T) => void
  workspace: string
  onSearch?: (q: string) => void
  onClose?: () => void
  /** Slim icon rail (desktop). */
  collapsed?: boolean
  onCollapse?: () => void
  onExpand?: () => void
  onHide?: () => void
}) {
  const { role } = useAuth()
  const [q, setQ] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const placed = useRef(false)
  const sections = [...new Set(nav.map((n) => n.section ?? ''))]

  // Ctrl/⌘+K focuses search.
  useEffect(() => {
    if (!onSearch) return
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (collapsed) { onExpand?.(); setTimeout(() => searchRef.current?.focus(), 350) } else searchRef.current?.focus()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onSearch, collapsed, onExpand])

  // The glowing pill slides to the active link.
  useLayoutEffect(() => {
    const list = listRef.current, pill = pillRef.current
    const btn = list?.querySelector<HTMLElement>(`[data-nav="${active}"]`)
    if (!list || !pill || !btn) return
    const to = { y: btn.offsetTop, height: btn.offsetHeight, opacity: 1 }
    if (!placed.current || prefersReducedMotion()) { gsap.set(pill, to); placed.current = true }
    else gsap.to(pill, { ...to, duration: 0.5, ease: 'power3.inOut' })
  }, [active, nav.length, collapsed])

  return (
    <div className={`glass flex h-full flex-col overflow-hidden !rounded-[22px] whitespace-nowrap ${collapsed ? 'px-2 py-3' : 'p-3'}`}>
      {collapsed ? (
        <div className="flex flex-col items-center gap-1 pt-1.5 pb-3">
          <span data-logo-target className="mb-2 inline-flex"><JEMonogram sizePx={34} /></span>
          <RailButton icon={ChevronsRight} label="Expand sidebar (Ctrl+B)" onClick={onExpand} />
          <RailButton icon={PanelLeftClose} label="Hide sidebar" onClick={onHide} />
        </div>
      ) : (
      <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-4">
        <span data-logo-target className="inline-flex"><JEMonogram sizePx={34} /></span>
        {/* Second line: the company name (full width, truncated with a tooltip). The role is on the user card below;
            the super admin, who has no company, gets the role as a label instead. Nothing can run into the buttons. */}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[15px] font-bold tracking-tight text-slate-900">JE Track</p>
          {role === 'SUPER_ADMIN' ? (
            <span className="mt-1 inline-block rounded-md px-1.5 py-px text-[10px] font-semibold text-blue-300" style={{ background: 'color-mix(in srgb, var(--accent) 18%, transparent)' }}>
              {ROLE_META[role].label}
            </span>
          ) : (
            <p className="mt-0.5 truncate text-xs text-slate-400" title={workspace}>{workspace}</p>
          )}
        </div>
        {onClose && <button onClick={onClose} className="btn-ghost p-1.5" aria-label="Close menu"><X className="h-5 w-5" /></button>}
        {onCollapse && (
          <div className="-mr-1 flex shrink-0">
            <RailButton icon={ChevronsLeft} label="Shrink sidebar (Ctrl+B)" onClick={onCollapse} />
            <RailButton icon={PanelLeftClose} label="Hide sidebar" onClick={onHide} />
          </div>
        )}
      </div>
      )}

      {onSearch && collapsed && (
        <div className="mb-3 flex justify-center">
          <RailButton icon={Search} label="Search orders (Ctrl+K)" onClick={() => { onExpand?.(); setTimeout(() => searchRef.current?.focus(), 350) }} />
        </div>
      )}
      {onSearch && !collapsed && (
        <form className="relative mb-4 px-1" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { onSearch(q.trim()); setQ('') } }}>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search orders" aria-label="Search orders"
            className="input py-2 pr-12 pl-9" />
          <kbd className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 rounded-md border border-white/10 px-1.5 text-[10px] text-slate-400">Ctrl K</kbd>
        </form>
      )}

      <div ref={listRef} className="scrollbar-thin relative flex-1 overflow-y-auto px-1">
        <span ref={pillRef} aria-hidden="true" className="pointer-events-none absolute top-0 right-1 left-1 rounded-xl opacity-0"
          style={{
            background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 34%, transparent), color-mix(in srgb, var(--accent) 12%, transparent))',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.18), inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent), 0 8px 24px -8px color-mix(in srgb, var(--accent) 70%, transparent)',
          }} />
        {sections.map((section) => (
          <div key={section} className="mb-4">
            {section && (collapsed
              ? <div className="mx-2 mb-2 border-t border-white/10" aria-hidden="true" />
              : <p className="mb-1.5 px-3 text-[10.5px] font-semibold tracking-[.12em] text-slate-400 uppercase">{section}</p>)}
            <ul className="space-y-0.5">
              {nav.filter((n) => (n.section ?? '') === section).map(({ id, label, icon: Icon, badge }) => {
                const isActive = id === active
                return (
                  <li key={id}>
                    <button
                      data-nav={id}
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      title={collapsed ? (badge ? `${label} (${badge})` : label) : undefined}
                      className={`relative z-10 flex w-full items-center rounded-xl py-2.5 text-[14px] font-medium transition-colors duration-200 ${collapsed ? 'justify-center px-0' : 'gap-3 px-3'} ${isActive ? 'text-slate-900' : 'text-slate-500 hover:bg-white/[.04] hover:text-slate-800'}`}
                    >
                      <Icon className={`h-[18px] w-[18px] shrink-0 transition-colors ${isActive ? 'text-blue-300' : ''}`} />
                      <span className={collapsed ? 'sr-only' : 'flex-1 text-left'}>{label}</span>
                      {!!badge && collapsed && (
                        <span className="absolute top-1.5 right-3 h-2 w-2 rounded-full ring-2 ring-[#0b0e22]" style={{ background: 'var(--accent-3)', boxShadow: '0 0 8px var(--accent-3)' }} aria-label={`${badge} new`} />
                      )}
                      {!!badge && !collapsed && (
                        <span className="rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white tabular" style={{ background: 'var(--accent-3)', boxShadow: '0 0 12px color-mix(in srgb, var(--accent-3) 60%, transparent)' }}>
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>

      {onClose && <ThemeRow />}
      <UserMenu rail={collapsed} />
    </div>
  )
}

function RailButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} aria-label={label} title={label}
      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[.07] hover:text-slate-900">
      <Icon className="h-4 w-4" />
    </button>
  )
}

/** Theme swatches inside the phone menu (the top-bar switcher is hidden there). */
function ThemeRow() {
  const { theme, setTheme } = useTheme()
  return (
    <div className="mt-2 px-2">
      <p className="mb-1.5 text-[10.5px] font-semibold tracking-[.12em] text-slate-400 uppercase">Theme</p>
      <div className="flex gap-2" role="radiogroup" aria-label="Theme">
        {THEMES.map((t) => (
          <button key={t.id} role="radio" aria-checked={theme === t.id} aria-label={t.label} title={t.label} onClick={() => setTheme(t.id)}
            className={`h-7 w-7 rounded-full transition ${theme === t.id ? 'ring-2 ring-white/70 ring-offset-2 ring-offset-transparent' : 'opacity-70 hover:opacity-100'}`}
            style={{ background: `linear-gradient(135deg, ${t.swatch[0]}, ${t.swatch[1]})` }} />
        ))}
      </div>
    </div>
  )
}

/** Account menu: the user card in the sidebar, or just the avatar in the top bar. */
function UserMenu({ compact = false, rail = false }: { compact?: boolean; rail?: boolean }) {
  const { username, fullName, role, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [modal, setModal] = useState<'profile' | 'password' | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const menu = open && (
    <div role="menu" className={`animate-pop-in absolute z-50 w-56 overflow-hidden rounded-2xl border border-white/10 py-1 shadow-2xl ${compact ? 'top-full right-0 mt-2' : rail ? 'bottom-full left-0 mb-2' : 'right-0 bottom-full left-0 mb-2'}`}
      style={{ background: 'var(--surface)', backdropFilter: 'blur(20px)' }}>
      <div className="border-b border-white/5 px-4 py-2.5">
        <p className="truncate text-sm font-semibold text-slate-900">{fullName}</p>
        <p className="truncate text-xs text-slate-400">@{username}</p>
      </div>
      <button role="menuitem" onClick={() => { setOpen(false); setModal('profile') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-white/5">
        <UserRound className="h-4 w-4 text-slate-400" /> Edit profile
      </button>
      <button role="menuitem" onClick={() => { setOpen(false); setModal('password') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-white/5">
        <KeyRound className="h-4 w-4 text-slate-400" /> Change password
      </button>
      <button role="menuitem" onClick={() => { logout(); navigate('/login') }} className="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-white/5" style={{ color: 'var(--neg)' }}>
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  )

  return (
    <div ref={ref} className="relative">
      {menu}
      {rail ? (
        <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" title={fullName ?? undefined}
          className="relative mx-auto mt-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[.06] bg-white/[.04] transition hover:bg-white/[.07]">
          <Avatar name={fullName ?? '?'} size="md" />
          <span className="live-dot absolute right-1.5 bottom-1.5 h-2 w-2 rounded-full ring-2 ring-[#0b0e22]" style={{ background: 'var(--pos)' }} />
        </button>
      ) : compact ? (
        <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
          className="flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-white/10 transition hover:ring-white/25">
          <Avatar name={fullName ?? '?'} size="md" />
        </button>
      ) : (
        <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu"
          className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-white/[.06] bg-white/[.04] p-2.5 text-left transition hover:bg-white/[.07]">
          <Avatar name={fullName ?? '?'} size="md" />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold text-slate-900">{fullName}</span>
            <span className="block truncate text-xs text-slate-400">{role && ROLE_META[role].label}</span>
          </span>
          <span className="live-dot h-2 w-2 rounded-full" style={{ background: 'var(--pos)' }} title="Online" />
          <ChevronsUpDown className="h-4 w-4 text-slate-400" />
        </button>
      )}
      <ChangePasswordModal open={modal === 'password'} onClose={() => setModal(null)} />
      {modal === 'profile' && <ProfileModal onClose={() => setModal(null)} />}
    </div>
  )
}

function RangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <label className="glass hidden h-10 items-center gap-2 px-3 text-[13px] font-medium text-slate-700 sm:flex">
      <CalendarDays className="h-4 w-4 text-slate-400" />
      <select value={value} onChange={(e) => onChange(Number(e.target.value) as Range)} aria-label="Date range"
        className="cursor-pointer appearance-none bg-transparent pr-1 focus:outline-none">
        {RANGES.map((r) => <option key={r} value={r}>Last {r} days</option>)}
      </select>
    </label>
  )
}

function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="glass flex h-10 w-10 items-center justify-center text-slate-500 transition hover:text-slate-900"
        aria-label="Theme" aria-haspopup="menu" aria-expanded={open}>
        <Palette className="h-[18px] w-[18px]" />
      </button>
      {open && (
        <div role="menu" className="animate-pop-in absolute top-full right-0 z-50 mt-2 w-48 rounded-2xl border border-white/10 p-1.5 shadow-2xl"
          style={{ background: 'var(--surface)', backdropFilter: 'blur(20px)' }}>
          <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Theme</p>
          {THEMES.map((t) => (
            <button key={t.id} role="menuitemradio" aria-checked={theme === t.id} onClick={() => { setTheme(t.id); setOpen(false) }}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition ${theme === t.id ? 'bg-white/[.08] text-slate-900' : 'text-slate-600 hover:bg-white/5'}`}>
              <span className="flex -space-x-1">{t.swatch.map((c) => <span key={c} className="h-4 w-4 rounded-full ring-2 ring-[#0b0e22]" style={{ background: c }} />)}</span>
              <span className="flex-1 text-left">{t.label}</span>
              {theme === t.id && <Check className="h-4 w-4 text-blue-300" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
