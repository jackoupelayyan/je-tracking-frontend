import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Clock3, Package, Target, Trophy, UserRoundX, UsersRound } from 'lucide-react'
import { errorMessage, getActivity, getAnalytics, getOrgStats, type Analytics } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { STATUS, STATUS_ORDER } from '../../lib/status'
import { timeAgo } from '../../lib/format'
import { canManageOrders } from '../../lib/roles'
import { CountUp, ErrorBanner, Skeleton, StatCard } from '../../components/ui'
import Avatar from '../../components/Avatar'

const RANGES = [7, 14, 30] as const

export default function OverviewTab({ onOpen }: { onOpen: (tab: 'orders' | 'activity', params?: Record<string, string>) => void }) {
  const { fullName, role } = useAuth()
  const manager = canManageOrders(role)
  const [days, setDays] = useState<(typeof RANGES)[number]>(14)
  const q = useQuery({ queryKey: ['org', 'analytics', days], queryFn: () => getAnalytics(days), refetchInterval: 60_000 })
  const statsQ = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats, refetchInterval: 60_000 })
  const activityQ = useQuery({ queryKey: ['org', 'activity', 'recent'], queryFn: () => getActivity(6), refetchInterval: 30_000 })

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const a = q.data
  const active = a ? a.byStatus.PENDING + a.byStatus.IN_TRANSIT + a.byStatus.OUT_FOR_DELIVERY : 0
  const deliveredInRange = a?.days.reduce((n, d) => n + d.delivered, 0) ?? 0

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{greeting}, {fullName?.split(' ')[0]} 👋</h2>
          <p className="text-sm text-slate-500">{manager ? "Here's how your company is doing." : "Here's how your deliveries are going."}</p>
        </div>
        <div className="flex w-fit gap-1 rounded-xl bg-slate-200/60 p-1 text-xs font-semibold" role="tablist" aria-label="Period">
          {RANGES.map((r) => (
            <button key={r} role="tab" aria-selected={days === r} onClick={() => setDays(r)}
              className={`rounded-lg px-3 py-1.5 transition ${days === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
              {r} days
            </button>
          ))}
        </div>
      </div>

      {q.error && <ErrorBanner message={errorMessage(q.error)} />}

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active orders" value={a ? active : '–'} icon={Package} hint={statsQ.data && `+${statsQ.data.createdLast7Days} this week`} />
        <StatCard label={`Delivered · ${days}d`} value={a ? deliveredInRange : '–'} icon={CheckCircle2} accent="bg-emerald-50 text-emerald-600" />
        <StatCard
          label="Avg. delivery time"
          value={a?.avgDeliveryHours != null ? <><CountUp value={a.avgDeliveryHours > 48 ? a.avgDeliveryHours / 24 : a.avgDeliveryHours} decimals={1} /><span className="ml-1 text-sm font-medium text-slate-400">{a.avgDeliveryHours > 48 ? 'days' : 'h'}</span></> : '–'}
          icon={Clock3} accent="bg-violet-50 text-violet-600" hint="From order to delivered"
        />
        <StatCard
          label="On-time rate"
          value={a?.onTimeRate != null ? <CountUp value={a.onTimeRate * 100} suffix="%" /> : '–'}
          icon={Target} accent="bg-amber-50 text-amber-600" hint="Delivered by the ETA"
        />
      </div>

      {manager && !!statsQ.data?.unassignedActive && (
        <button onClick={() => onOpen('orders', { assignee: 'unassigned' })}
          className="animate-page card-hover flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4 text-left">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-600"><UserRoundX className="h-5 w-5" /></span>
          <span className="flex-1 text-sm">
            <b className="text-amber-900">{statsQ.data.unassignedActive} active order{statsQ.data.unassignedActive > 1 ? 's' : ''} without a driver</b>
            <span className="block text-amber-700">Assign them so nothing waits.</span>
          </span>
          <ArrowRight className="h-4 w-4 text-amber-600" />
        </button>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Orders per day</h3>
            <div className="flex gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />Created</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />Delivered</span>
            </div>
          </div>
          {a ? <BarChart data={a.days} /> : <Skeleton className="h-56" />}
        </div>
        <div className="card p-5">
          <h3 className="mb-4 font-semibold text-slate-900">By status</h3>
          {a ? <Donut data={a} /> : <Skeleton className="mx-auto h-40 w-40 rounded-full" />}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5">
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-900"><Trophy className="h-4 w-4 text-amber-500" /> Top drivers</h3>
          {!a ? <Skeleton className="h-40" /> : a.topDrivers.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Assign orders to see who's delivering.</p>
          ) : (
            <ol className="space-y-3">
              {a.topDrivers.map((d, i) => {
                const max = Math.max(1, ...a.topDrivers.map((x) => x.delivered))
                return (
                  <li key={d.id} className="flex items-center gap-3">
                    <span className={`w-4 text-center text-xs font-bold ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`}>{i + 1}</span>
                    <Avatar name={d.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex justify-between text-sm"><span className="truncate font-medium">{d.name}</span><span className="text-slate-500 tabular-nums">{d.delivered}</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="grow-x h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${(d.delivered / max) * 100}%`, animationDelay: `${i * 80}ms` }} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{d.active} active now</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>

        <div className="card p-5">
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-900"><UsersRound className="h-4 w-4 text-violet-500" /> Teams</h3>
          {!a ? <Skeleton className="h-40" /> : a.teams.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Give orders to teams to compare them here.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {a.teams.map((t) => (
                <li key={t.id}>
                  <button onClick={() => onOpen('orders', { team: t.id })} className="flex w-full items-center justify-between py-2.5 text-left text-sm hover:text-blue-600">
                    <span className="font-medium">{t.name}</span>
                    <span className="flex gap-3 text-xs text-slate-500"><span><b className="text-slate-700">{t.active}</b> active</span><span><b className="text-emerald-600">{t.delivered}</b> delivered</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Latest activity</h3>
            <button onClick={() => onOpen('activity')} className="text-xs font-medium text-blue-600 hover:text-blue-800">See all</button>
          </div>
          {!activityQ.data ? <Skeleton className="h-40" /> : activityQ.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Nothing yet.</p>
          ) : (
            <ul className="stagger space-y-3">
              {activityQ.data.map((x) => (
                <li key={x.id} className="flex gap-2.5 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${x.internalNote ? 'bg-amber-400' : x.status ? STATUS[x.status].dot : 'bg-slate-300'}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-slate-700"><b className="font-semibold">{x.authorName?.split(' ')[0] ?? 'Update'}</b> · {x.message}</span>
                    <span className="text-xs text-slate-400"><span className="font-mono">{x.trackingNumber}</span> · {timeAgo(x.createdAt)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function BarChart({ data }: { data: Analytics['days'] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.created, d.delivered]))
  const ticks = [max, Math.round(max / 2), 0]
  const every = data.length > 14 ? 5 : data.length > 7 ? 2 : 1
  return (
    <div className="flex h-56 gap-2">
      <div className="flex flex-col justify-between pb-6 text-right text-[10px] text-slate-400 tabular-nums">{ticks.map((t, i) => <span key={i}>{t}</span>)}</div>
      <div className="relative flex-1">
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
          {ticks.map((_, i) => <div key={i} className="border-t border-dashed border-slate-100" />)}
        </div>
        <div className="relative flex h-full items-end gap-[3px] sm:gap-1.5">
          {data.map((d, i) => {
            const label = new Date(d.date + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
            return (
              <div key={d.date} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                <div className="flex h-[calc(100%-24px)] w-full items-end justify-center gap-[2px]">
                  <div className="grow-y w-1/2 max-w-3 rounded-t bg-gradient-to-t from-blue-600 to-blue-400 transition-opacity group-hover:opacity-80"
                    style={{ height: `${(d.created / max) * 100}%`, minHeight: d.created ? 3 : 0, animationDelay: `${i * 25}ms` }} />
                  <div className="grow-y w-1/2 max-w-3 rounded-t bg-gradient-to-t from-emerald-600 to-emerald-400 transition-opacity group-hover:opacity-80"
                    style={{ height: `${(d.delivered / max) * 100}%`, minHeight: d.delivered ? 3 : 0, animationDelay: `${i * 25 + 60}ms` }} />
                </div>
                <span className={`mt-1.5 h-[18px] text-[10px] text-slate-400 ${i % every === 0 || i === data.length - 1 ? '' : 'invisible'}`}>
                  {new Date(d.date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric' })}
                </span>
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] whitespace-nowrap text-white shadow-lg group-hover:block">
                  <b>{label}</b><br />{d.created} created · {d.delivered} delivered
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Donut({ data }: { data: Analytics }) {
  const total = STATUS_ORDER.reduce((n, s) => n + data.byStatus[s], 0)
  const r = 52
  const c = 2 * Math.PI * r
  const colors: Record<string, string> = { PENDING: '#f59e0b', IN_TRANSIT: '#3b82f6', OUT_FOR_DELIVERY: '#8b5cf6', DELIVERED: '#10b981', CANCELLED: '#ef4444' }
  let offset = 0
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <svg width="148" height="148" viewBox="0 0 148 148" className="-rotate-90">
          <circle cx="74" cy="74" r={r} fill="none" stroke="#f1f5f9" strokeWidth="16" />
          {total > 0 && STATUS_ORDER.map((s) => {
            const len = (data.byStatus[s] / total) * c
            const el = (
              <circle key={s} cx="74" cy="74" r={r} fill="none" stroke={colors[s]} strokeWidth="16"
                strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset}
                style={{ transition: 'stroke-dasharray .8s cubic-bezier(.16,1,.3,1), stroke-dashoffset .8s cubic-bezier(.16,1,.3,1)' }} />
            )
            offset += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums"><CountUp value={total} /></span>
          <span className="text-[11px] text-slate-400">orders</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-xs">
        {STATUS_ORDER.map((s) => (
          <li key={s} className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-slate-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[s] }} />{STATUS[s].label}</span>
            <b className="tabular-nums">{data.byStatus[s]}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
