import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Download, Package, Pencil, Plus, RefreshCw, Trash2, TrendingUp, Truck, Users } from 'lucide-react'
import {
  addOrgUser, createOrg, deleteOrg, errorMessage, getAdminStats, getAllOrders, getOrgUsers, getOrgs, resetUserPassword, setUserActive, updateOrg,
  type AdminStats, type Employee, type Organization, type OrderStatus,
} from '../api/client'
import ResetPasswordModal, { generatePassword } from '../components/ResetPasswordModal'
import Avatar from '../components/Avatar'
import { CopyButton } from '../components/ui'
import { ROLE_META } from '../lib/roles'
import { timeAgo } from '../lib/format'
import { useToast } from '../components/Toast'
import AppHeader from '../components/AppHeader'
import Modal, { ConfirmModal } from '../components/Modal'
import { FilterBar, OrderCard, matchesSearch, sortOrders, statusCounts, type SortKey } from '../components/OrderList'
import { EmptyState, ErrorBanner, Spinner, StatCard } from '../components/ui'
import { STATUS, STATUS_ORDER } from '../lib/status'
import { downloadOrdersCsv } from '../lib/csv'

type Tab = 'orgs' | 'orders'
type Dialog = { kind: 'create' } | { kind: 'edit' | 'people' | 'delete'; org: Organization } | null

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
          <StatCard label="Companies" value={stats?.totalOrganizations ?? '–'} icon={Building2} hint={stats && `${stats.totalUsers} employees`} />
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
              {t === 'orgs' ? `Companies (${orgsQ.data?.length ?? 0})` : `All orders (${ordersQ.data?.length ?? 0})`}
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
            onPeople={(org) => setDialog({ kind: 'people', org })}
            onDelete={(org) => setDialog({ kind: 'delete', org })}
          />
        ) : (
          <OrdersTab orgs={orgsQ.data ?? []} query={ordersQ} />
        )}
      </main>

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <OrgFormModal org={dialog.kind === 'edit' ? dialog.org : undefined} onClose={() => setDialog(null)} onSaved={(msg) => { toast(msg); refresh() }} />
      )}
      {dialog?.kind === 'people' && <PeopleModal org={dialog.org} onClose={() => setDialog(null)} />}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Delete company?"
        message={dialog?.kind === 'delete' && (
          <>
            All <b>{dialog.org.employeeCount}</b> employee accounts of <b>{dialog.org.name}</b> lose access immediately.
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
  orgs, loading, error, onCreate, onEdit, onPeople, onDelete,
}: {
  orgs?: Organization[]
  loading: boolean
  error: unknown
  onCreate: () => void
  onEdit: (o: Organization) => void
  onPeople: (o: Organization) => void
  onDelete: (o: Organization) => void
}) {
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const list = (orgs ?? []).filter((o) => !q || [o.name, o.contactEmail, o.phone].some((v) => v?.toLowerCase().includes(q)))

  return (
    <div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input type="search" className="input flex-1" placeholder="Search companies…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search organizations" />
        <button onClick={onCreate} className="btn-primary"><Plus className="h-4 w-4" /> Add company</button>
      </div>
      {loading ? (
        <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
      ) : error ? (
        <ErrorBanner message={errorMessage(error)} />
      ) : !orgs?.length ? (
        <EmptyState icon={Building2} title="No companies yet">Add a logistics company. You'll create its first admin account, who can then add their own employees.</EmptyState>
      ) : list.length === 0 ? (
        <EmptyState icon={Building2} title="No matching companies" />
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
                  {[org.contactEmail, org.phone].filter(Boolean).join(' · ') || 'No contact details'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  <b className="text-slate-600">{org.employeeCount}</b> employees · <b className="text-slate-600">{org.orderCount}</b> orders · <b className="text-slate-600">{org.activeOrderCount}</b> active · since {new Date(org.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex shrink-0">
                <button className="btn-ghost p-2" onClick={() => onEdit(org)} title="Edit" aria-label={`Edit ${org.name}`}><Pencil className="h-4 w-4" /></button>
                <button className="btn-ghost p-2" onClick={() => onPeople(org)} title="Employees" aria-label={`Employees of ${org.name}`}><Users className="h-4 w-4" /></button>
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
              <option value="">All companies</option>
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
  const [form, setForm] = useState({
    name: org?.name ?? '', contactEmail: org?.contactEmail ?? '', phone: org?.phone ?? '', address: org?.address ?? '',
    adminFullName: '', adminUsername: '', adminPassword: org ? '' : generatePassword(),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const contact = { contactEmail: form.contactEmail.trim() || undefined, phone: form.phone.trim() || undefined }
      if (org) {
        await updateOrg(org.id, { name: form.name, ...contact, address: form.address.trim() || undefined })
        onSaved('Company saved')
      } else {
        await createOrg({ name: form.name, ...contact, adminFullName: form.adminFullName, adminUsername: form.adminUsername.trim(), adminPassword: form.adminPassword })
        onSaved(`${form.name} created. Share @${form.adminUsername.trim()}'s password with them.`)
      }
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={org ? 'Edit company' : 'Add company'}>
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="o-name">Company name *</label>
          <input id="o-name" className="input" value={form.name} onChange={set('name')} placeholder="Acme Logistics" required maxLength={120} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="o-email">Contact email</label>
            <input id="o-email" type="email" className="input" value={form.contactEmail} onChange={set('contactEmail')} placeholder="ops@acme.com" />
          </div>
          <div>
            <label className="label" htmlFor="o-phone">Phone</label>
            <input id="o-phone" type="tel" className="input" value={form.phone} onChange={set('phone')} maxLength={40} />
          </div>
        </div>
        {org ? (
          <div>
            <label className="label" htmlFor="o-address">Address</label>
            <input id="o-address" className="input" value={form.address} onChange={set('address')} maxLength={300} />
          </div>
        ) : (
          <fieldset className="space-y-4 rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">First admin account</legend>
            <p className="-mt-2 text-xs text-slate-500">This person signs in as the company admin and adds the rest of the team.</p>
            <div>
              <label className="label" htmlFor="o-admin-name">Full name *</label>
              <input id="o-admin-name" className="input" value={form.adminFullName} onChange={set('adminFullName')} required maxLength={120} placeholder="Alex Manager" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="o-user">Username *</label>
                <input id="o-user" className="input" value={form.adminUsername} onChange={set('adminUsername')} placeholder="acme_admin" required pattern="[a-zA-Z0-9_.\-]{3,40}" title="3-40 letters, digits, '.', '_' or '-'" autoComplete="off" />
              </div>
              <div>
                <label className="label" htmlFor="o-pw">Temporary password *</label>
                <div className="flex gap-1">
                  <input id="o-pw" className="input font-mono" value={form.adminPassword} onChange={set('adminPassword')} required minLength={8} autoComplete="off" />
                  <CopyButton text={form.adminPassword} className="btn-secondary shrink-0 px-3" title="Copy password" />
                </div>
              </div>
            </div>
          </fieldset>
        )}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : org ? 'Save' : 'Create company'}</button>
      </form>
    </Modal>
  )
}

/** A company's employees, for support: reset a password or switch an account on/off. */
function PeopleModal({ org, onClose }: { org: Organization; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin', 'org-users', org.id], queryFn: () => getOrgUsers(org.id) })
  const [resetFor, setResetFor] = useState<Employee | null>(null)
  const [adding, setAdding] = useState(false)
  const toggle = useMutation({
    mutationFn: (e: Employee) => setUserActive(e.id, !e.active),
    onSuccess: (_, e) => { toast(`${e.fullName} ${e.active ? 'deactivated' : 'reactivated'}`); qc.invalidateQueries({ queryKey: ['admin'] }) },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  return (
    <>
      <Modal open={!resetFor && !adding} onClose={onClose} title={`${org.name} · employees`} subtitle={`${q.data?.length ?? org.employeeCount} accounts`} size="lg">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>A company can have several admins. Add one here if they lost access to theirs.</span>
          <button className="btn-secondary shrink-0 px-3 py-1.5 text-xs" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" /> Add admin</button>
        </div>
        {q.isLoading ? (
          <div className="flex justify-center p-10"><Spinner /></div>
        ) : q.error ? (
          <div className="p-5"><ErrorBanner message={errorMessage(q.error)} /></div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {(q.data ?? []).map((e) => (
              <li key={e.id} className={`flex items-center gap-3 px-5 py-3 ${e.active ? '' : 'opacity-60'}`}>
                <Avatar name={e.fullName} muted={!e.active} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-800">
                    {e.fullName}
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_META[e.role].badge}`}>{ROLE_META[e.role].label}</span>
                    {!e.active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">Deactivated</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    @{e.username} · {e.lastLoginAt ? `last sign-in ${timeAgo(e.lastLoginAt)}` : 'never signed in'} · {e.activeAssigned} active orders
                  </p>
                </div>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setResetFor(e)}>Reset password</button>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => toggle.mutate(e)} disabled={toggle.isPending}>{e.active ? 'Deactivate' : 'Reactivate'}</button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
      {adding && (
        <AddAdminModal
          org={org}
          onClose={() => setAdding(false)}
          onAdded={(name) => { toast(`${name} added as an admin of ${org.name}`); qc.invalidateQueries({ queryKey: ['admin'] }) }}
        />
      )}
      {resetFor && (
        <ResetPasswordModal
          name={resetFor.fullName}
          username={resetFor.username}
          onClose={() => setResetFor(null)}
          onSubmit={async (pw) => { await resetUserPassword(resetFor.id, pw); toast(`Password reset for ${resetFor.fullName}`) }}
        />
      )}
    </>
  )
}

function AddAdminModal({ org, onClose, onAdded }: { org: Organization; onClose: () => void; onAdded: (name: string) => void }) {
  const [form, setForm] = useState({ fullName: '', username: '', password: generatePassword(), email: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await addOrgUser(org.id, { ...form, username: form.username.trim(), email: form.email.trim() || undefined, role: 'ORG_ADMIN' })
      onAdded(form.fullName)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Add admin" subtitle={org.name} size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="a-name">Full name *</label>
          <input id="a-name" className="input" value={form.fullName} onChange={set('fullName')} required maxLength={120} />
        </div>
        <div>
          <label className="label" htmlFor="a-email">Email</label>
          <input id="a-email" type="email" className="input" value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label" htmlFor="a-user">Username *</label>
          <input id="a-user" className="input" value={form.username} onChange={set('username')} required pattern="[a-zA-Z0-9_.\-]{3,40}" title="3-40 letters, digits, '.', '_' or '-'" autoComplete="off" />
        </div>
        <div>
          <label className="label" htmlFor="a-pw">Temporary password *</label>
          <div className="flex gap-1">
            <input id="a-pw" className="input font-mono" value={form.password} onChange={set('password')} required minLength={8} autoComplete="off" />
            <CopyButton text={form.password} className="btn-secondary shrink-0 px-3" title="Copy password" />
          </div>
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Adding…' : 'Add admin'}</button>
      </form>
    </Modal>
  )
}
