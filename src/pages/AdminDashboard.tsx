import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Download, KeyRound, Package, Pencil, Plus, RefreshCw, Trash2, TrendingUp, Truck } from 'lucide-react'
import {
  createOrg, deleteOrg, errorMessage, getAdminStats, getAllOrders, getOrgs, resetOrgPassword, updateOrg,
  type AdminStats, type Organization, type OrderStatus,
} from '../api/client'
import { useToast } from '../components/Toast'
import AppHeader from '../components/AppHeader'
import Modal, { ConfirmModal } from '../components/Modal'
import { FilterBar, OrderCard, matchesSearch, sortOrders, statusCounts, type SortKey } from '../components/OrderList'
import { EmptyState, ErrorBanner, Spinner, StatCard } from '../components/ui'
import { STATUS, STATUS_ORDER } from '../lib/status'
import { downloadOrdersCsv } from '../lib/csv'

type Tab = 'orgs' | 'orders'
type Dialog = { kind: 'create' } | { kind: 'edit' | 'password' | 'delete'; org: Organization } | null

export default function AdminDashboard() {
  const qc = useQueryClient()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('orgs')
  const [dialog, setDialog] = useState<Dialog>(null)

  const orgsQ = useQuery({ queryKey: ['admin', 'orgs'], queryFn: getOrgs })
  const ordersQ = useQuery({ queryKey: ['admin', 'orders'], queryFn: () => getAllOrders(), refetchInterval: 60_000 })
  const statsQ = useQuery({ queryKey: ['admin', 'stats'], queryFn: getAdminStats, refetchInterval: 60_000 })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })

  const stats = statsQ.data
  const active = stats ? stats.byStatus.PENDING + stats.byStatus.IN_TRANSIT + stats.byStatus.OUT_FOR_DELIVERY : undefined

  const del = useMutation({
    mutationFn: (o: Organization) => deleteOrg(o.id),
    onSuccess: (_, o) => { toast(`${o.name} deleted`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  return (
    <div className="min-h-screen">
      <AppHeader
        dark
        subtitle="Super Admin Panel"
        actions={
          <button onClick={refresh} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white" title="Refresh" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${ordersQ.isFetching || orgsQ.isFetching ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="bg-slate-900 pb-16">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 px-4 pt-6 lg:grid-cols-4">
          <StatCard label="Organizations" value={stats?.totalOrganizations ?? '–'} icon={Building2} />
          <StatCard label="Total orders" value={stats?.totalOrders ?? '–'} icon={Package} accent="bg-slate-100 text-slate-600" hint={stats && `+${stats.createdLast7Days} this week`} />
          <StatCard label="Active shipments" value={active ?? '–'} icon={Truck} accent="bg-violet-50 text-violet-600" />
          <StatCard label="Delivered" value={stats?.byStatus.DELIVERED ?? '–'} icon={TrendingUp} accent="bg-emerald-50 text-emerald-600" />
        </div>
      </div>

      <main className="mx-auto -mt-10 max-w-6xl px-4 pb-10">
        {stats && stats.totalOrders > 0 && <StatusBreakdown stats={stats} />}

        <div className="mb-5 flex w-fit gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          {(['orgs', 'orders'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${tab === t ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t === 'orgs' ? `Organizations (${orgsQ.data?.length ?? 0})` : `All orders (${ordersQ.data?.length ?? 0})`}
            </button>
          ))}
        </div>

        {tab === 'orgs' ? (
          <OrgsTab
            orgs={orgsQ.data}
            loading={orgsQ.isLoading}
            error={orgsQ.error}
            onCreate={() => setDialog({ kind: 'create' })}
            onEdit={(org) => setDialog({ kind: 'edit', org })}
            onPassword={(org) => setDialog({ kind: 'password', org })}
            onDelete={(org) => setDialog({ kind: 'delete', org })}
          />
        ) : (
          <OrdersTab orgs={orgsQ.data ?? []} query={ordersQ} />
        )}
      </main>

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <OrgFormModal org={dialog.kind === 'edit' ? dialog.org : undefined} onClose={() => setDialog(null)} onSaved={(msg) => { toast(msg); refresh() }} />
      )}
      {dialog?.kind === 'password' && (
        <ResetPasswordModal org={dialog.org} onClose={() => setDialog(null)} onDone={() => toast(`Password reset for @${dialog.org.username}`)} />
      )}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Delete organization?"
        message={dialog?.kind === 'delete' && (
          <>
            <b>{dialog.org.name}</b> (@{dialog.org.username}) will lose access immediately.
            {dialog.org.orderCount > 0 && <> All <b>{dialog.org.orderCount}</b> of its orders and their tracking links will be deleted too.</>} This can't be undone.
          </>
        )}
        onConfirm={() => dialog?.kind === 'delete' && del.mutate(dialog.org)}
      />
    </div>
  )
}

function StatusBreakdown({ stats }: { stats: AdminStats }) {
  return (
    <div className="card mb-6 p-4">
      <p className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">Orders by status</p>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
        {STATUS_ORDER.map((s) => stats.byStatus[s] > 0 && (
          <div key={s} className={STATUS[s].dot} style={{ width: `${(stats.byStatus[s] / stats.totalOrders) * 100}%` }} title={`${STATUS[s].label}: ${stats.byStatus[s]}`} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        {STATUS_ORDER.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${STATUS[s].dot}`} /> {STATUS[s].label} <b className="tabular-nums">{stats.byStatus[s]}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

function OrgsTab({
  orgs, loading, error, onCreate, onEdit, onPassword, onDelete,
}: {
  orgs?: Organization[]
  loading: boolean
  error: unknown
  onCreate: () => void
  onEdit: (o: Organization) => void
  onPassword: (o: Organization) => void
  onDelete: (o: Organization) => void
}) {
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const list = (orgs ?? []).filter((o) => !q || [o.name, o.username, o.contactEmail].some((v) => v?.toLowerCase().includes(q)))

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input type="search" className="input flex-1" placeholder="Search organizations…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search organizations" />
        <button onClick={onCreate} className="btn-primary"><Plus className="h-4 w-4" /> Add organization</button>
      </div>
      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : error ? (
        <ErrorBanner message={errorMessage(error)} />
      ) : !orgs?.length ? (
        <EmptyState icon={Building2} title="No organizations yet">Add a logistics partner so they can start creating orders.</EmptyState>
      ) : list.length === 0 ? (
        <EmptyState icon={Building2} title="No matching organizations" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((org) => (
            <div key={org.id} className="card flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-sm font-bold text-white uppercase">
                {org.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-800">{org.name}</p>
                <p className="truncate text-xs text-slate-500">
                  @{org.username}{org.contactEmail && <> · {org.contactEmail}</>}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  <b className="text-slate-600">{org.orderCount}</b> orders · <b className="text-slate-600">{org.activeOrderCount}</b> active · since {new Date(org.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex shrink-0">
                <button className="btn-ghost p-2" onClick={() => onEdit(org)} title="Edit" aria-label={`Edit ${org.name}`}><Pencil className="h-4 w-4" /></button>
                <button className="btn-ghost p-2" onClick={() => onPassword(org)} title="Reset password" aria-label={`Reset password for ${org.name}`}><KeyRound className="h-4 w-4" /></button>
                <button className="btn-ghost p-2 hover:text-red-600" onClick={() => onDelete(org)} title="Delete" aria-label={`Delete ${org.name}`}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function OrdersTab({ orgs, query }: { orgs: Organization[]; query: ReturnType<typeof useQuery<Awaited<ReturnType<typeof getAllOrders>>>> }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL')
  const [sort, setSort] = useState<SortKey>('newest')
  const [org, setOrg] = useState('')

  const orders = useMemo(() => query.data ?? [], [query.data])
  const searched = useMemo(
    () => orders.filter((o) => (!org || o.organizationName === org) && matchesSearch(o, search.trim())),
    [orders, org, search],
  )
  const visible = useMemo(() => sortOrders(status === 'ALL' ? searched : searched.filter((o) => o.status === status), sort), [searched, status, sort])

  return (
    <div>
      <FilterBar
        search={search} onSearch={setSearch} status={status} onStatus={setStatus} sort={sort} onSort={setSort}
        counts={statusCounts(searched)}
        right={
          <>
            <select className="input w-auto max-w-40" value={org} onChange={(e) => setOrg(e.target.value)} aria-label="Filter by organization">
              <option value="">All organizations</option>
              {orgs.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}
            </select>
            <button className="btn-secondary" disabled={!visible.length} onClick={() => downloadOrdersCsv(visible, `all-orders-${new Date().toISOString().slice(0, 10)}.csv`)} title="Export the orders shown to CSV">
              <Download className="h-4 w-4" />
            </button>
          </>
        }
      />
      {query.isLoading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : query.error ? (
        <ErrorBanner message={errorMessage(query.error)} />
      ) : visible.length === 0 ? (
        <EmptyState icon={Package} title={orders.length ? 'No matching orders' : 'No orders yet'} />
      ) : (
        <div className="space-y-2">{visible.map((o) => <OrderCard key={o.id} order={o} showOrg />)}</div>
      )}
    </div>
  )
}

function OrgFormModal({ org, onClose, onSaved }: { org?: Organization; onClose: () => void; onSaved: (msg: string) => void }) {
  const [form, setForm] = useState({ name: org?.name ?? '', username: org?.username ?? '', password: '', contactEmail: org?.contactEmail ?? '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const contactEmail = form.contactEmail.trim() || undefined
      if (org) {
        await updateOrg(org.id, { name: form.name, contactEmail })
        onSaved('Organization saved')
      } else {
        await createOrg({ name: form.name, username: form.username, password: form.password, contactEmail })
        onSaved(`${form.name} created. Share the username and password with them.`)
      }
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={org ? 'Edit organization' : 'Add organization'} size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="o-name">Organization name *</label>
          <input id="o-name" className="input" value={form.name} onChange={set('name')} placeholder="Acme Logistics" required maxLength={120} />
        </div>
        <div>
          <label className="label" htmlFor="o-email">Contact email</label>
          <input id="o-email" type="email" className="input" value={form.contactEmail} onChange={set('contactEmail')} placeholder="ops@acme.com" />
        </div>
        {!org && (
          <>
            <div>
              <label className="label" htmlFor="o-user">Username *</label>
              <input id="o-user" className="input" value={form.username} onChange={set('username')} placeholder="acme_logistics" required pattern="[a-zA-Z0-9_.\-]{3,40}" title="3-40 letters, digits, '.', '_' or '-'" autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="o-pw">Password *</label>
              <input id="o-pw" type="password" className="input" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" />
              <p className="mt-1 text-xs text-slate-400">At least 8 characters. They can change it after signing in.</p>
            </div>
          </>
        )}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : org ? 'Save' : 'Create organization'}</button>
      </form>
    </Modal>
  )
}

function ResetPasswordModal({ org, onClose, onDone }: { org: Organization; onClose: () => void; onDone: () => void }) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const generate = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    const bytes = crypto.getRandomValues(new Uint32Array(12))
    setPw(Array.from(bytes, (b) => chars[b % chars.length]).join(''))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await resetOrgPassword(org.id, pw)
      onDone()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Reset password" subtitle={`${org.name} · @${org.username}`} size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="r-pw">New password</label>
          <div className="flex gap-2">
            <input id="r-pw" className="input font-mono" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} autoComplete="off" />
            <button type="button" className="btn-secondary shrink-0" onClick={generate}>Generate</button>
          </div>
          <p className="mt-1 text-xs text-slate-400">Copy it before saving, then share it with the organization securely.</p>
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
      </form>
    </Modal>
  )
}
