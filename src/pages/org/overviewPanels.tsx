import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, Package, Target, Trophy } from 'lucide-react'
import { errorMessage, getAnalytics, getChannels, getMyOrders, getOrgStats } from '../../api/client'
import { STATUS, STATUS_ORDER, StatusBadge } from '../../lib/status'
import { timeAgo } from '../../lib/format'
import { AreaChart, AnimatedNumber, MiniBars, PanelHeader, ProgressRows, Ring, StatPanel, halfChange } from '../../components/glass/charts'
import { ErrorBanner, Skeleton } from '../../components/ui'
import Avatar from '../../components/Avatar'
import type { PanelSpec } from '../../components/BentoStage'
import type { Range } from '../../components/AppShell'

export const STATUS_COLOR: Record<string, string> = {
  PENDING: 'var(--accent-4)', IN_TRANSIT: 'var(--accent)', OUT_FOR_DELIVERY: 'var(--accent-2)', DELIVERED: 'var(--pos)', CANCELLED: 'var(--neg)',
}

const dayLabel = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function useAnalytics(range: Range) {
  return useQuery({ queryKey: ['org', 'analytics', range], queryFn: () => getAnalytics(range), refetchInterval: 60_000 })
}

export function overviewPanels(range: Range, opts: { chatOn: boolean; goOrders: (p?: Record<string, string>) => void }): PanelSpec[] {
  return [
    { id: 'active', span: { lg: 3 }, content: <ActiveStat range={range} /> },
    { id: 'delivered', span: { lg: 3 }, content: <DeliveredStat range={range} /> },
    { id: 'avg', span: { lg: 3 }, content: <AvgStat range={range} /> },
    { id: 'ontime', span: { lg: 3 }, content: <OnTimeStat range={range} /> },
    { id: 'chart', span: { lg: 8 }, content: <OrdersChart range={range} /> },
    { id: 'today', span: { lg: 4, md: 2 }, content: <TodayPanel range={range} chatOn={opts.chatOn} /> },
    { id: 'recent', span: { lg: 5, md: 2 }, content: <RecentOrders onAll={() => opts.goOrders()} /> },
    { id: 'status', span: { lg: 4 }, content: <StatusPanel range={range} /> },
    { id: 'drivers', span: { lg: 3 }, content: <DriversPanel range={range} /> },
  ]
}

function ActiveStat({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  const stats = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats }).data
  const created = a?.days.map((d) => d.created)
  return (
    <StatPanel icon={Package} label="Active orders" color="var(--accent)"
      value={a ? a.byStatus.PENDING + a.byStatus.IN_TRANSIT + a.byStatus.OUT_FOR_DELIVERY : null}
      change={created ? halfChange(created) : null} spark={created}
      hint={stats ? `+${stats.createdLast7Days} this week` : undefined} />
  )
}

function DeliveredStat({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  const delivered = a?.days.map((d) => d.delivered)
  return (
    <StatPanel icon={CheckCircle2} label={`Delivered · ${range} days`} color="var(--pos)"
      value={delivered ? delivered.reduce((x, y) => x + y, 0) : null}
      change={delivered ? halfChange(delivered) : null} spark={delivered} hint={`${range}-day total`} />
  )
}

function AvgStat({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  const h = a?.avgDeliveryHours
  const days = h != null && h > 48
  return (
    <StatPanel icon={Clock3} label="Avg. delivery time" color="var(--accent-2)"
      value={h == null ? null : days ? h / 24 : h} decimals={1} suffix={days ? ' d' : ' h'}
      hint={h == null ? 'No deliveries in this period yet' : 'From order to delivered'} />
  )
}

function OnTimeStat({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  return (
    <StatPanel icon={Target} label="On-time rate" color="var(--accent-4)"
      value={a?.onTimeRate == null ? null : a.onTimeRate * 100} suffix="%"
      hint={a?.onTimeRate == null ? 'Needs delivered orders with an ETA' : 'Delivered by the estimated date'} />
  )
}

function OrdersChart({ range }: { range: Range }) {
  const q = useAnalytics(range)
  const [show, setShow] = useState<'both' | 'created' | 'delivered'>('both')
  const a = q.data
  const series = a ? [
    ...(show !== 'delivered' ? [{ name: 'Created', values: a.days.map((d) => d.created), color: 'var(--accent)' }] : []),
    ...(show !== 'created' ? [{ name: 'Delivered', values: a.days.map((d) => d.delivered), color: 'var(--accent-2)' }] : []),
  ] : []
  return (
    <div className="p-5">
      <PanelHeader title="Orders" subtitle={`Last ${range} days · by day`}
        right={
          <div className="flex rounded-xl border border-white/[.08] bg-white/[.03] p-0.5 text-xs font-medium" role="tablist" aria-label="Series">
            {(['both', 'created', 'delivered'] as const).map((s) => (
              <button key={s} role="tab" aria-selected={show === s} onClick={() => setShow(s)}
                className={`rounded-[10px] px-2.5 py-1 capitalize transition ${show === s ? 'bg-white/10 text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-700'}`}>{s}</button>
            ))}
          </div>
        } />
      {q.error ? <ErrorBanner message={errorMessage(q.error)} /> : !a ? <Skeleton className="h-[230px]" /> : (
        <AreaChart key={show + range} labels={a.days.map((d) => dayLabel(d.date))} series={series} />
      )}
    </div>
  )
}

function TodayPanel({ range, chatOn }: { range: Range; chatOn: boolean }) {
  const a = useAnalytics(range).data
  const stats = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats }).data
  const channels = useQuery({ queryKey: ['org', 'chat', 'channels'], queryFn: getChannels, enabled: chatOn }).data
  const today = a?.days[a.days.length - 1]
  const created = a?.days.reduce((n, d) => n + d.created, 0) ?? 0
  const delivered = a?.days.reduce((n, d) => n + d.delivered, 0) ?? 0
  const share = created ? Math.min(1, delivered / created) : 0
  const unread = channels?.reduce((n, c) => n + c.unread, 0) ?? 0
  const rows = [
    { label: 'Created today', value: today?.created, color: 'var(--accent)' },
    { label: 'Delivered today', value: today?.delivered, color: 'var(--accent-2)' },
    { label: 'Unassigned', value: stats?.unassignedActive, color: 'var(--accent-3)' },
    ...(chatOn ? [{ label: 'Unread messages', value: unread, color: 'var(--accent-4)' }] : []),
  ]
  return (
    <div className="flex h-full flex-col p-5">
      <PanelHeader title="Today" subtitle={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        right={<span className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ color: 'var(--pos)', background: 'color-mix(in srgb, var(--pos) 14%, transparent)' }}><span className="live-dot h-1.5 w-1.5 rounded-full" style={{ background: 'var(--pos)' }} />Live</span>} />
      {!a ? <Skeleton className="h-40" /> : (
        <>
          <div className="flex items-center gap-5">
            <Ring value={share} size={122}>
              <span className="text-2xl font-semibold text-slate-900"><AnimatedNumber value={Math.round(share * 100)} suffix="%" /></span>
              <span className="text-[10px] leading-tight text-slate-400">delivered of<br />{range}-day orders</span>
            </Ring>
            <ul className="min-w-0 flex-1 space-y-2.5">
              {rows.map((r) => (
                <li key={r.label} className="flex items-center gap-2 text-[13px]">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.color, boxShadow: `0 0 8px ${r.color}` }} />
                  <span className="flex-1 truncate text-slate-500">{r.label}</span>
                  <b className="text-slate-900 tabular">{r.value ?? '—'}</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-auto pt-5">
            <p className="mb-2 flex justify-between text-[11px] text-slate-400"><span>Orders created per day</span><span>last {Math.min(14, a.days.length)} days</span></p>
            <MiniBars values={a.days.slice(-14).map((d) => d.created)} labels={a.days.slice(-14).map((d) => dayLabel(d.date))} />
          </div>
        </>
      )}
    </div>
  )
}

function RecentOrders({ onAll }: { onAll: () => void }) {
  const q = useQuery({ queryKey: ['org', 'orders'], queryFn: () => getMyOrders(), refetchInterval: 60_000 })
  const list = (q.data ?? []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)
  return (
    <div className="p-5">
      <PanelHeader title="Recent orders" subtitle={q.data ? `${q.data.length} orders in total` : undefined}
        right={<button onClick={onAll} className="text-xs font-semibold text-blue-300 hover:text-blue-200">View all</button>} />
      {q.isLoading ? <Skeleton className="h-48" /> : q.error ? <ErrorBanner message={errorMessage(q.error)} /> : list.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">No orders yet.</p>
      ) : (
        <ul className="divide-y divide-white/[.05]">
          {list.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[.06] text-slate-500"><Package className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-900">{o.customerName}</p>
                <p className="truncate font-mono text-[11px] text-slate-400">{o.trackingNumber} · {o.destination}</p>
              </div>
              {o.assignedTo && <span className="hidden sm:block"><Avatar name={o.assignedTo.fullName} size="sm" /></span>}
              <StatusBadge status={o.status} />
              <span className="hidden w-16 text-right text-[11px] text-slate-400 xl:block">{timeAgo(o.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StatusPanel({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  const total = a ? STATUS_ORDER.reduce((n, s) => n + a.byStatus[s], 0) : 0
  return (
    <div className="p-5">
      <PanelHeader title="Orders by status" subtitle={`${total} orders`} />
      {!a ? <Skeleton className="h-44" /> : (
        <ProgressRows rows={STATUS_ORDER.map((s) => ({ label: STATUS[s].label, value: a.byStatus[s], color: STATUS_COLOR[s], display: `${total ? Math.round((a.byStatus[s] / total) * 100) : 0}% · ${a.byStatus[s]}` }))} />
      )}
    </div>
  )
}

function DriversPanel({ range }: { range: Range }) {
  const a = useAnalytics(range).data
  return (
    <div className="p-5">
      <PanelHeader title={<span className="flex items-center gap-2"><Trophy className="h-4 w-4" style={{ color: 'var(--accent-4)' }} />Top drivers</span>} subtitle={`Delivered · last ${range} days`} />
      {!a ? <Skeleton className="h-44" /> : a.topDrivers.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">Assign orders to see who's delivering.</p>
      ) : (
        <ol className="space-y-3">
          {a.topDrivers.slice(0, 5).map((d, i) => (
            <li key={d.id} className="flex items-center gap-2.5">
              <span className="w-3 text-center text-[11px] font-bold" style={{ color: i === 0 ? 'var(--accent-4)' : undefined }}>{i + 1}</span>
              <Avatar name={d.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-slate-800">{d.name}</span>
                <span className="block text-[11px] text-slate-400">{d.active} active</span>
              </span>
              <b className="text-sm text-slate-900 tabular">{d.delivered}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
