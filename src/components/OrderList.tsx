import { useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, CalendarClock, ChevronDown, Lock, Mail, MapPin, Phone, UserRound } from 'lucide-react'
import type { Order, OrderStatus } from '../api/client'
import Avatar from './Avatar'
import { STATUS, STATUS_ORDER, StatusBadge } from '../lib/status'
import { formatDate, formatDateTime, isOverdue, timeAgo } from '../lib/format'

export type SortKey = 'newest' | 'oldest' | 'updated' | 'eta'

export function sortOrders(orders: Order[], sort: SortKey) {
  const list = [...orders]
  switch (sort) {
    case 'oldest': return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    case 'updated': return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    case 'eta': return list.sort((a, b) => (a.estimatedDelivery ?? '9999').localeCompare(b.estimatedDelivery ?? '9999'))
    default: return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }
}

export function matchesSearch(o: Order, q: string) {
  if (!q) return true
  const needle = q.toLowerCase()
  return [o.trackingNumber, o.customerName, o.customerPhone, o.customerEmail, o.origin, o.destination, o.organizationName, o.assignedTo?.fullName, o.team?.name]
    .some((v) => v?.toLowerCase().includes(needle))
}

export function FilterBar({
  search, onSearch, status, onStatus, sort, onSort, counts, right,
}: {
  search: string
  onSearch: (v: string) => void
  status: OrderStatus | 'ALL'
  onStatus: (s: OrderStatus | 'ALL') => void
  sort: SortKey
  onSort: (s: SortKey) => void
  counts: Record<OrderStatus | 'ALL', number>
  right?: ReactNode
}) {
  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Search tracking #, customer, phone, city…"
          className="input flex-1"
          aria-label="Search orders"
        />
        <div className="flex gap-2">
          <select value={sort} onChange={(e) => onSort(e.target.value as SortKey)} className="input w-auto" aria-label="Sort orders">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="updated">Recently updated</option>
            <option value="eta">Delivery date</option>
          </select>
          {right}
        </div>
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {(['ALL', ...STATUS_ORDER] as const).map((s) => (
          <button
            key={s}
            onClick={() => onStatus(s)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              status === s ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {s !== 'ALL' && <span className={`h-1.5 w-1.5 rounded-full ${STATUS[s].dot}`} />}
            {s === 'ALL' ? 'All' : STATUS[s].label}
            <span className={`tabular-nums ${status === s ? 'text-white/60' : 'text-slate-400'}`}>{counts[s]}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function statusCounts(orders: Order[]) {
  const counts = { ALL: orders.length } as Record<OrderStatus | 'ALL', number>
  STATUS_ORDER.forEach((s) => (counts[s] = 0))
  orders.forEach((o) => counts[o.status]++)
  return counts
}

export function OrderCard({
  order, actions, showOrg = false, assignControl,
}: {
  order: Order
  actions?: ReactNode
  showOrg?: boolean
  /** Shown in the expanded panel, e.g. a quick-assign dropdown. */
  assignControl?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const overdue = isOverdue(order.estimatedDelivery, order.status)
  const last = order.updates[order.updates.length - 1]
  const internalCount = order.updates.filter((u) => u.internalNote).length

  return (
    <div className="card overflow-hidden transition duration-200 hover:border-slate-300 hover:shadow-md hover:shadow-slate-200/50">
      <div className="flex items-start gap-3 p-4">
        <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS[order.status].dot}`} />
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-blue-600">{order.trackingNumber}</span>
            <StatusBadge status={order.status} />
            {overdue && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset">
                <AlertTriangle className="h-3 w-3" /> Late
              </span>
            )}
            {order.team && (
              <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-xs font-medium text-violet-700">{order.team.name}</span>
            )}
            {order.assignedTo ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-2 pl-0.5 text-xs text-slate-600">
                <Avatar name={order.assignedTo.fullName} size="xs" /> {order.assignedTo.fullName}
              </span>
            ) : !showOrg && !['DELIVERED', 'CANCELLED'].includes(order.status) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-xs text-slate-400">
                <UserRound className="h-3 w-3" /> Unassigned
              </span>
            )}
          </div>
          <p className="truncate text-sm font-medium text-slate-800">
            {order.customerName}
            {showOrg && <span className="font-normal text-slate-400"> · {order.organizationName}</span>}
          </p>
          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
            {order.origin} <ArrowRight className="h-3 w-3 shrink-0" /> {order.destination}
          </p>
          <p className="mt-1 truncate text-xs text-slate-400">
            {last ? <>Last: {last.message} · {timeAgo(last.createdAt)}</> : <>Created {timeAgo(order.createdAt)}</>}
            {order.estimatedDelivery && <> · ETA {formatDate(order.estimatedDelivery)}</>}
          </p>
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          {actions}
          <button onClick={() => setOpen((o) => !o)} className="btn-ghost p-2" aria-label={open ? 'Collapse' : 'Expand'}>
            <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {open && (
        <div className="animate-fade-in grid gap-5 border-t border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <dl className="space-y-2 text-sm">
            {order.customerPhone && (
              <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" /><a href={`tel:${order.customerPhone}`} className="hover:text-blue-600">{order.customerPhone}</a></div>
            )}
            {order.customerEmail && (
              <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-400" /><a href={`mailto:${order.customerEmail}`} className="truncate hover:text-blue-600">{order.customerEmail}</a></div>
            )}
            {order.estimatedDelivery && (
              <div className={`flex items-center gap-2 ${overdue ? 'text-amber-700' : ''}`}><CalendarClock className="h-4 w-4 text-slate-400" />ETA {formatDate(order.estimatedDelivery)}</div>
            )}
            {order.description && <p className="text-slate-600">{order.description}</p>}
            <p className="text-xs text-slate-400">
              Created {formatDateTime(order.createdAt)}{order.createdByName && <> by {order.createdByName}</>}
            </p>
            {assignControl && <div className="pt-2">{assignControl}</div>}
          </dl>
          <div>
            <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Timeline {internalCount > 0 && <span className="font-normal normal-case text-amber-600">· {internalCount} internal</span>}
            </p>
            {order.updates.length === 0 ? (
              <p className="text-xs text-slate-400">No updates posted yet.</p>
            ) : (
              <ol className="space-y-2.5 border-l-2 border-slate-200 pl-4">
                {[...order.updates].reverse().map((u) => (
                  <li key={u.id} className={`relative text-xs ${u.internalNote ? '-ml-1 rounded-lg bg-amber-50 px-2 py-1' : ''}`}>
                    <span className={`absolute top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-50 ${u.internalNote ? '-left-[17px] bg-amber-400' : `-left-[21px] ${u.status ? STATUS[u.status].dot : 'bg-slate-300'}`}`} />
                    <p className="font-medium text-slate-700">
                      {u.internalNote && <Lock className="mr-1 inline h-3 w-3 text-amber-600" aria-label="Internal note" />}
                      {u.message}
                    </p>
                    <p className="text-slate-400">
                      {formatDateTime(u.createdAt)}
                      {u.authorName && <> · {u.authorName}</>}
                      {u.location && <><MapPin className="ml-2 inline h-3 w-3" /> {u.location}</>}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

