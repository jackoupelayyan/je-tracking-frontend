import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { ArrowRight, CalendarClock, History, MapPin, Package, RefreshCw, Search, Share2, X } from 'lucide-react'
import { trackOrder, errorMessage, type PublicOrder } from '../api/client'
import { PROGRESS_STEPS, STATUS, StatusBadge } from '../lib/status'
import { formatDate, formatDateTime, isOverdue, timeAgo, trackingUrl } from '../lib/format'
import { CopyButton, ErrorBanner, Spinner } from '../components/ui'
import Logo from '../components/Logo'
import GlowBackground from '../components/GlowBackground'

const RECENT_KEY = 'recentTracking'
const readRecent = (): string[] => {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') } catch { return [] }
}

export default function TrackPage() {
  const { trackingNumber: param } = useParams<{ trackingNumber?: string }>()
  const navigate = useNavigate()
  const tracking = param?.trim().toUpperCase() ?? ''
  const [input, setInput] = useState(tracking)
  const [recent, setRecent] = useState<string[]>(readRecent)

  // Keep the box in sync when the URL changes (back/forward, recent links).
  const [prevTracking, setPrevTracking] = useState(tracking)
  if (prevTracking !== tracking) {
    setPrevTracking(tracking)
    setInput(tracking)
  }

  const { data: order, error, isFetching, isLoading, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['track', tracking],
    queryFn: () => trackOrder(tracking),
    enabled: !!tracking,
    retry: (count, err) => !(axios.isAxiosError(err) && err.response?.status === 404) && count < 1,
    // Keep the page live while the parcel is moving.
    refetchInterval: (q) => (q.state.data && !['DELIVERED', 'CANCELLED'].includes(q.state.data.status) ? 30_000 : false),
  })

  useEffect(() => {
    if (!order) return
    setRecent((prev) => {
      const next = [order.trackingNumber, ...prev.filter((t) => t !== order.trackingNumber)].slice(0, 5)
      localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      return next
    })
  }, [order])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = input.trim().toUpperCase()
    if (t) navigate(`/track/${encodeURIComponent(t)}`)
  }

  const removeRecent = (t: string) => {
    const next = recent.filter((r) => r !== t)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
    setRecent(next)
  }

  const notFound = axios.isAxiosError(error) && error.response?.status === 404

  return (
    <div className="relative min-h-screen">
      <GlowBackground spot={tracking ? 2 : 0} />
      <header className="sticky top-0 z-30 border-b border-white/[.06] backdrop-blur-xl" style={{ background: 'rgba(7,10,24,.55)' }}>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/track"><Logo size="md" subtitle="Real-Time Order Tracking" /></Link>
          <Link to="/login" className="btn-secondary px-3 py-1.5 text-xs">Staff Portal <ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 py-8 sm:py-12">
        {!tracking && (
          <div className="animate-page mb-8 text-center">
            <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Where's my package?</h1>
            <p className="mt-2 text-slate-500">Enter the tracking number you received to see live updates.</p>
          </div>
        )}

        <form onSubmit={submit} className="card mb-4 p-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. TRK-A1B2C3D4"
                aria-label="Tracking number"
                autoFocus={!tracking}
                className="w-full rounded-xl border-0 py-3 pr-3 pl-11 font-mono text-base tracking-wider uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <button className="btn-primary px-6" disabled={!input.trim() || (isFetching && input.trim().toUpperCase() === tracking)}>
              Track
            </button>
          </div>
        </form>

        {recent.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1 text-slate-400"><History className="h-3.5 w-3.5" /> Recent:</span>
            {recent.map((t) => (
              <span key={t} className="inline-flex items-center rounded-full border border-slate-200 bg-white text-slate-600">
                <Link to={`/track/${t}`} className="py-1 pl-3 pr-1 font-mono hover:text-blue-600">{t}</Link>
                <button onClick={() => removeRecent(t)} aria-label={`Remove ${t}`} className="rounded-full p-1 text-slate-300 hover:text-slate-500">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {isLoading && (
          <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
        )}

        {error && !order && (
          notFound ? (
            <div className="card px-6 py-12 text-center">
              <Package className="mx-auto mb-3 h-12 w-12 text-slate-300" />
              <p className="font-semibold text-slate-700">No order found for <span className="font-mono">{tracking}</span></p>
              <p className="mt-1 text-sm text-slate-500">Check the number for typos. Tracking numbers look like <span className="font-mono">TRK-XXXXXXXX</span>.</p>
            </div>
          ) : <ErrorBanner message={errorMessage(error)} />
        )}

        {order && (
          <OrderView order={order} refreshing={isFetching} updatedAt={dataUpdatedAt} onRefresh={() => refetch()} />
        )}
      </main>

      <footer className="relative z-10 pb-8 text-center text-xs text-slate-400">© {new Date().getFullYear()} JE Track</footer>
    </div>
  )
}

function OrderView({ order, refreshing, updatedAt, onRefresh }: { order: PublicOrder; refreshing: boolean; updatedAt: number; onRefresh: () => void }) {
  const s = STATUS[order.status]
  const Icon = s.icon
  const overdue = isOverdue(order.estimatedDelivery, order.status)
  const timeline = [...order.updates].reverse()
  const share = async () => {
    const url = trackingUrl(order.trackingNumber)
    if (navigator.share) {
      try { await navigator.share({ title: `Tracking ${order.trackingNumber}`, url }) } catch { /* dismissed */ }
    } else {
      await navigator.clipboard?.writeText(url)
    }
  }

  return (
    <div className="stagger space-y-5">
      {/* Status hero */}
      <div className={`overflow-hidden rounded-2xl bg-gradient-to-br ${s.banner} p-6 text-white shadow-lg`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20">
              {!['DELIVERED', 'CANCELLED'].includes(order.status) && <span className="animate-ping-slow absolute inset-0 rounded-2xl bg-white/30" />}
              <Icon className="relative h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-medium tracking-wider uppercase opacity-80">Current status</p>
              <p className="text-2xl font-bold">{s.label}</p>
              <p className="text-sm opacity-80">Updated {timeAgo(order.updatedAt)}</p>
            </div>
          </div>
          <div className="flex gap-1">
            <CopyButton text={order.trackingNumber} title="Copy tracking number" className="rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white" />
            <button onClick={share} title="Share tracking link" className="rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white">
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-white/20 pt-4">
          <div>
            <p className="text-xs opacity-80">Tracking number</p>
            <p className="font-mono text-lg font-semibold tracking-wider">{order.trackingNumber}</p>
          </div>
          {order.estimatedDelivery && order.status !== 'CANCELLED' && (
            <div className="text-right">
              <p className="text-xs opacity-80">{order.status === 'DELIVERED' ? 'Was expected' : overdue ? 'Expected (running late)' : 'Estimated delivery'}</p>
              <p className="font-semibold">{formatDate(order.estimatedDelivery)}</p>
            </div>
          )}
        </div>
      </div>

      {order.status !== 'CANCELLED' && <ProgressStepper order={order} />}

      {/* Route + details */}
      <div className="card p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-400">From</p>
            <p className="truncate font-semibold text-slate-800">{order.origin}</p>
          </div>
          <div className="flex flex-1 items-center gap-1 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-slate-300" />
            <span className="h-px flex-1 border-t-2 border-dashed border-slate-200" />
            <ArrowRight className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-xs text-slate-400">To</p>
            <p className="truncate font-semibold text-slate-800">{order.destination}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm">
          <div><dt className="text-slate-400">Recipient</dt><dd className="font-medium">{order.customerName}</dd></div>
          <div><dt className="text-slate-400">Carrier</dt><dd className="font-medium">{order.organizationName}</dd></div>
          <div><dt className="text-slate-400">Ordered</dt><dd className="font-medium">{formatDateTime(order.createdAt)}</dd></div>
          {order.estimatedDelivery && (
            <div>
              <dt className="text-slate-400">Estimated delivery</dt>
              <dd className={`flex items-center gap-1 font-medium ${overdue ? 'text-amber-600' : ''}`}>
                <CalendarClock className="h-4 w-4" /> {formatDate(order.estimatedDelivery)}
              </dd>
            </div>
          )}
          {order.description && <div className="col-span-2"><dt className="text-slate-400">Contents</dt><dd className="font-medium">{order.description}</dd></div>}
        </dl>
      </div>

      {/* Timeline */}
      <div className="card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">Tracking history</h2>
          <button onClick={onRefresh} className="btn-ghost text-xs" disabled={refreshing} title={`Last checked ${new Date(updatedAt).toLocaleTimeString()}`}>
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
        {timeline.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No updates yet. Check back soon!</p>
        ) : (
          <ol className="relative">
            {timeline.map((u, i) => {
              const meta = u.status ? STATUS[u.status] : null
              return (
                <li key={u.id} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < timeline.length - 1 && <span className="absolute top-5 left-[9px] h-full w-0.5 bg-slate-100" />}
                  <span className={`relative mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${i === 0 ? (meta?.dot ?? 'bg-blue-500') : 'bg-slate-200'}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm ${i === 0 ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'}`}>{u.message}</p>
                      {u.status && i === 0 && <StatusBadge status={u.status} />}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
                      <span>{formatDateTime(u.createdAt)}</span>
                      {u.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{u.location}</span>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </div>
  )
}

function ProgressStepper({ order }: { order: PublicOrder }) {
  const current = PROGRESS_STEPS.indexOf(order.status)
  return (
    <div className="card px-4 py-5 sm:px-6">
      <ol className="flex items-start">
        {PROGRESS_STEPS.map((step, i) => {
          const done = i <= current
          const StepIcon = STATUS[step].icon
          return (
            <li key={step} className="relative flex flex-1 flex-col items-center text-center">
              {i > 0 && (
                <span className="absolute top-5 right-1/2 h-1 w-full -translate-y-1/2 overflow-hidden rounded bg-slate-100">
                  {i <= current && <span className="grow-x block h-full bg-blue-500" style={{ animationDelay: `${i * 180}ms` }} />}
                </span>
              )}
              <span
                className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                  done ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-200 bg-white text-slate-300'
                } ${i === current ? 'ring-4 ring-blue-100' : ''}`}
              >
                <StepIcon className="h-5 w-5" />
              </span>
              <span className={`mt-2 text-[11px] leading-tight font-medium sm:text-xs ${done ? 'text-slate-800' : 'text-slate-400'}`}>
                {STATUS[step].label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
