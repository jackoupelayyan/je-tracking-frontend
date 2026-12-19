import { useQuery } from '@tanstack/react-query'
import { Activity as ActivityIcon, Lock, MapPin } from 'lucide-react'
import { errorMessage, getActivity } from '../../api/client'
import { STATUS, StatusBadge } from '../../lib/status'
import { formatDateTime, timeAgo } from '../../lib/format'
import { EmptyState, ErrorBanner, Spinner } from '../../components/ui'
import Avatar from '../../components/Avatar'

/** Who did what, newest first. Groups entries by day. */
export default function ActivityTab() {
  const q = useQuery({ queryKey: ['org', 'activity'], queryFn: () => getActivity(100), refetchInterval: 30_000 })

  if (q.isLoading) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
  if (q.error) return <ErrorBanner message={errorMessage(q.error)} />
  const items = q.data ?? []
  if (!items.length) return <EmptyState icon={ActivityIcon} title="No activity yet">Updates your team posts on orders will appear here.</EmptyState>

  const days = new Map<string, typeof items>()
  for (const a of items) {
    const day = new Date(a.createdAt).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
    days.set(day, [...(days.get(day) ?? []), a])
  }

  return (
    <div className="space-y-6">
      {[...days.entries()].map(([day, list]) => (
        <section key={day}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">{day}</h3>
          <ol className="card divide-y divide-slate-100">
            {list.map((a) => (
              <li key={a.id} className={`flex gap-3 p-4 ${a.internalNote ? 'bg-amber-50/50' : ''}`}>
                {a.authorName ? <Avatar name={a.authorName} size="sm" /> : <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${a.status ? STATUS[a.status].dot : 'bg-slate-300'}`} />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-700">
                    {a.authorName ? (
                      <><b className="font-semibold text-slate-900">{a.authorName}</b>{' '}
                      {a.internalNote ? <><Lock className="inline h-3 w-3 text-amber-600" /> noted</> : 'posted'} on{' '}</>
                    ) : 'Update on '}
                    <span className="font-mono text-blue-600">{a.trackingNumber}</span> <span className="text-slate-400">({a.customerName})</span>
                  </p>
                  <p className="mt-0.5 text-sm text-slate-900">“{a.message}”</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                    <span title={formatDateTime(a.createdAt)}>{timeAgo(a.createdAt)}</span>
                    {a.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{a.location}</span>}
                    {a.status && !a.internalNote && <StatusBadge status={a.status} />}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
