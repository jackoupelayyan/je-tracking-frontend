import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Activity as ActivityIcon, Building2, CheckCircle2, Lock, MessageSquare, Package, Shield, Truck, UserRoundX, Users } from 'lucide-react'
import { getActivity, getAnalytics, getCompany, getOrgStats, type Employee, type OrderStatus } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { canManageOrders } from '../../lib/roles'
import { AnimatedNumber, PanelHeader, ProgressRows, StatPanel } from '../../components/glass/charts'
import { Skeleton } from '../../components/ui'
import type { PanelSpec } from '../../components/BentoStage'
import type { Range } from '../../components/AppShell'

/** Stat panels above the order list; clicking filters the list (status lives in the URL). */
export function orderStatPanels(range: Range, analyticsOn: boolean): PanelSpec[] {
  return [
    { id: 'o-total', span: { lg: 3 }, content: <OrdersStat kind="total" range={range} analyticsOn={analyticsOn} /> },
    { id: 'o-progress', span: { lg: 3 }, content: <OrdersStat kind="progress" range={range} analyticsOn={analyticsOn} /> },
    { id: 'o-third', span: { lg: 3 }, content: <OrdersStat kind="third" range={range} analyticsOn={analyticsOn} /> },
    { id: 'o-delivered', span: { lg: 3 }, content: <OrdersStat kind="delivered" range={range} analyticsOn={analyticsOn} /> },
  ]
}

function OrdersStat({ kind, range, analyticsOn }: { kind: 'total' | 'progress' | 'third' | 'delivered'; range: Range; analyticsOn: boolean }) {
  const { role } = useAuth()
  const manager = canManageOrders(role)
  const [params, setParams] = useSearchParams()
  const stats = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats, refetchInterval: 60_000 }).data
  const a = useQuery({ queryKey: ['org', 'analytics', range], queryFn: () => getAnalytics(range), enabled: analyticsOn }).data
  const filter = (status: OrderStatus | null, assignee?: string) => setParams((p) => {
    const n = new URLSearchParams(p)
    if (status) n.set('status', status); else n.delete('status')
    if (assignee) n.set('assignee', assignee); else n.delete('assignee')
    return n
  }, { replace: true })
  const b = stats?.byStatus

  if (kind === 'total') return (
    <StatPanel icon={Package} label={manager ? 'Total orders' : 'My orders'} value={stats?.total} color="var(--accent)"
      spark={a?.days.map((d) => d.created)} hint={stats && `+${stats.createdLast7Days} this week`}
      onClick={() => filter(null)} />
  )
  if (kind === 'progress') return (
    <StatPanel icon={Truck} label="In progress" value={b ? b.PENDING + b.IN_TRANSIT + b.OUT_FOR_DELIVERY : undefined} color="var(--accent-2)"
      hint="Received, in transit or out for delivery" onClick={() => filter('IN_TRANSIT')} />
  )
  if (kind === 'third') return manager ? (
    <StatPanel icon={UserRoundX} label="Unassigned" value={stats?.unassignedActive} color="var(--accent-3)"
      hint="Active, no one assigned" onClick={() => filter(null, params.get('assignee') === 'unassigned' ? undefined : 'unassigned')} />
  ) : (
    <StatPanel icon={Truck} label="Out for delivery" value={b?.OUT_FOR_DELIVERY} color="var(--accent-3)" onClick={() => filter('OUT_FOR_DELIVERY')} />
  )
  return (
    <StatPanel icon={CheckCircle2} label="Delivered" value={b?.DELIVERED} color="var(--pos)"
      spark={a?.days.map((d) => d.delivered)} hint={stats && `${stats.deliveredLast7Days} this week`} onClick={() => filter('DELIVERED')} />
  )
}

/** People counts above the team list. */
export function teamStatPanels(people: Employee[]): PanelSpec[] {
  const active = people.filter((e) => e.active)
  const count = (r: string) => active.filter((e) => e.role === r).length
  return [
    { id: 't-all', span: { lg: 3 }, content: <StatPanel icon={Users} label="Active employees" value={active.length} color="var(--accent)" hint={`${people.length - active.length} deactivated`} /> },
    { id: 't-admins', span: { lg: 3 }, content: <StatPanel icon={Shield} label="Admins" value={count('ORG_ADMIN')} color="var(--accent-2)" hint="Manage people and settings" /> },
    { id: 't-disp', span: { lg: 3 }, content: <StatPanel icon={MessageSquare} label="Dispatchers" value={count('DISPATCHER')} color="var(--accent-3)" hint="Create and assign orders" /> },
    { id: 't-drivers', span: { lg: 3 }, content: <StatPanel icon={Truck} label="Drivers" value={count('DRIVER')} color="var(--accent-4)" hint={`${active.filter((e) => e.role === 'DRIVER').reduce((n, e) => n + e.activeAssigned, 0)} active deliveries`} /> },
  ]
}

/** Summary next to the activity feed, from the same activity data. */
export function ActivitySummary() {
  const q = useQuery({ queryKey: ['org', 'activity'], queryFn: () => getActivity(100), refetchInterval: 30_000 })
  const items = q.data ?? []
  const today = new Date().toDateString()
  const todayCount = items.filter((a) => new Date(a.createdAt).toDateString() === today).length
  const notes = items.filter((a) => a.internalNote).length
  const by = new Map<string, number>()
  items.forEach((a) => a.authorName && by.set(a.authorName, (by.get(a.authorName) ?? 0) + 1))
  const top = [...by.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  const colors = ['var(--accent)', 'var(--accent-2)', 'var(--accent-3)', 'var(--accent-4)', 'var(--pos)']
  return (
    <div className="p-5">
      <PanelHeader title={<span className="flex items-center gap-2"><ActivityIcon className="h-4 w-4 text-blue-300" />Summary</span>} subtitle={`Latest ${items.length} updates`} />
      {q.isLoading ? <Skeleton className="h-48" /> : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[.06] bg-white/[.03] p-3">
              <p className="text-[11px] text-slate-400">Today</p>
              <p className="text-[28px] leading-tight font-semibold text-slate-900"><AnimatedNumber value={todayCount} /></p>
            </div>
            <div className="rounded-2xl border border-white/[.06] bg-white/[.03] p-3">
              <p className="flex items-center gap-1 text-[11px] text-slate-400"><Lock className="h-3 w-3" />Internal notes</p>
              <p className="text-[28px] leading-tight font-semibold text-slate-900"><AnimatedNumber value={notes} /></p>
            </div>
          </div>
          <p className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">Most active</p>
          {top.length ? (
            <ProgressRows rows={top.map(([name, n], i) => ({ label: name, value: n, color: colors[i], display: `${n} updates` }))} />
          ) : <p className="text-sm text-slate-400">No updates yet.</p>}
        </>
      )}
    </div>
  )
}

/** Company at a glance, next to the company form. */
export function CompanySummary() {
  const { hasFeature } = useAuth()
  const q = useQuery({ queryKey: ['org', 'company'], queryFn: getCompany })
  const c = q.data
  const features: [string, boolean][] = [
    ['Chat', hasFeature('CHAT')], ['Announcements', hasFeature('ANNOUNCEMENTS')], ['Polls', hasFeature('POLLS')],
    ['Teams', hasFeature('TEAMS')], ['Internal notes', hasFeature('INTERNAL_NOTES')], ['Analytics', hasFeature('ANALYTICS')], ['CSV export', hasFeature('EXPORT')],
  ]
  return (
    <div className="p-5">
      <PanelHeader title={<span className="flex items-center gap-2"><Building2 className="h-4 w-4 text-blue-300" />At a glance</span>} subtitle={c?.name} />
      {!c ? <Skeleton className="h-48" /> : (
        <>
          <div className="mb-5 grid grid-cols-3 gap-2 text-center">
            {[['Employees', c.employeeCount], ['Orders', c.orderCount], ['Active', c.activeOrderCount]].map(([l, v]) => (
              <div key={l as string} className="rounded-2xl border border-white/[.06] bg-white/[.03] px-2 py-3">
                <p className="text-[22px] leading-tight font-semibold text-slate-900"><AnimatedNumber value={v as number} /></p>
                <p className="text-[11px] text-slate-400">{l}</p>
              </div>
            ))}
          </div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-slate-400 uppercase">Features</p>
          <ul className="flex flex-wrap gap-1.5">
            {features.map(([name, on]) => (
              <li key={name} className={`rounded-full px-2.5 py-1 text-xs font-medium ${on ? 'text-slate-800' : 'text-slate-400 line-through'}`}
                style={{ background: on ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'rgba(255,255,255,.04)' }}>{name}</li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-slate-400">Features are switched on or off by the platform administrator.</p>
        </>
      )}
    </div>
  )
}
