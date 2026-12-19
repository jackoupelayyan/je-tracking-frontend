import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AtSign, Bell, CheckCheck, Megaphone, Package, UsersRound, type LucideIcon } from 'lucide-react'
import { getNotifications, markAllNotificationsRead, markNotificationRead, type AppNotification, type NotificationType } from '../api/client'
import { timeAgo } from '../lib/format'

const ICONS: Record<NotificationType, { icon: LucideIcon; tone: string }> = {
  ORDER_ASSIGNED: { icon: Package, tone: 'bg-blue-50 text-blue-600' },
  MENTION: { icon: AtSign, tone: 'bg-violet-50 text-violet-600' },
  ANNOUNCEMENT: { icon: Megaphone, tone: 'bg-amber-50 text-amber-600' },
  ADDED_TO_GROUP: { icon: UsersRound, tone: 'bg-emerald-50 text-emerald-600' },
}

export const NOTIFICATIONS_KEY = ['org', 'notifications']

export default function NotificationBell({ dark = false }: { dark?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: NOTIFICATIONS_KEY, queryFn: getNotifications, refetchInterval: 20_000 })
  const unread = q.data?.unread ?? 0

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])

  const openItem = async (n: AppNotification) => {
    setOpen(false)
    if (!n.read) await markNotificationRead(n.id).catch(() => {})
    qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
    if (n.link) navigate(n.link)
  }

  const readAll = async () => {
    await markAllNotificationsRead().catch(() => {})
    qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEY })
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={`relative rounded-xl p-2 transition ${dark ? 'text-slate-300 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className={`h-5 w-5 ${unread ? 'origin-top animate-[wiggle_1s_ease-in-out]' : ''}`} />
        {unread > 0 && (
          <span className="animate-bounce-in absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white tabular-nums">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="animate-pop-in absolute right-0 z-50 mt-2 w-[min(92vw,380px)] origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl shadow-slate-900/10">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && (
              <button onClick={readAll} className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <ul className="scrollbar-thin max-h-[60vh] overflow-y-auto">
            {(q.data?.items ?? []).length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-slate-400">
                <Bell className="mx-auto mb-2 h-8 w-8 text-slate-200" />
                You're all caught up
              </li>
            )}
            {(q.data?.items ?? []).map((n) => {
              const { icon: Icon, tone } = ICONS[n.type]
              return (
                <li key={n.id}>
                  <button onClick={() => openItem(n)} className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${n.read ? '' : 'bg-blue-50/40'}`}>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read ? 'text-slate-600' : 'font-semibold text-slate-900'}`}>{n.title}</span>
                      {n.body && <span className="line-clamp-2 block text-xs text-slate-500">{n.body}</span>}
                      <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-500" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
