import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BarChart3, Building2, Download, LayoutDashboard, Lock, Megaphone, MessagesSquare, Package, Pencil, Plus, RefreshCw,
  Settings2, ShieldCheck, ShieldOff, Trash2, Truck, Users, UsersRound, type LucideIcon,
} from 'lucide-react'
import {
  addOrgUser, createOrg, deleteOrg, errorMessage, getAdminStats, getAllOrders, getOrgUsers, getOrgs, resetUserPassword, setUserActive, updateOrg,
  updateOrgSettings, ALL_FEATURES,
  type Employee, type Feature, type Organization, type OrderStatus,
} from '../api/client'
import ResetPasswordModal, { generatePassword } from '../components/ResetPasswordModal'
import Avatar from '../components/Avatar'
import { ROLE_META } from '../lib/roles'
import { timeAgo } from '../lib/format'
import { useToast } from '../components/Toast'
import AppShell, { type NavItem } from '../components/AppShell'
import BentoStage, { type PanelSpec } from '../components/BentoStage'
import { PanelHeader, ProgressRows, StatPanel } from '../components/glass/charts'
import { STATUS_COLOR } from './org/overviewPanels'
import { useSearchParams } from 'react-router-dom'
import Modal, { ConfirmModal } from '../components/Modal'
import { FilterBar, OrderCard, matchesSearch, sortOrders, statusCounts, type SortKey } from '../components/OrderList'
import { CopyButton, EmptyState, ErrorBanner, SkeletonList, Spinner } from '../components/ui'
import { STATUS, STATUS_ORDER } from '../lib/status'
import { downloadOrdersCsv } from '../lib/csv'

type Tab = 'overview' | 'orgs' | 'orders'
type Dialog = { kind: 'create' } | { kind: 'edit' | 'people' | 'settings' | 'delete'; org: Organization } | null

export default function AdminDashboard() {
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'
  const [dialog, setDialog] = useState<Dialog>(null)

  const orgsQ = useQuery({ queryKey: ['admin', 'orgs'], queryFn: getOrgs })
  const ordersQ = useQuery({ queryKey: ['admin', 'orders'], queryFn: () => getAllOrders(), refetchInterval: 60_000 })
  const statsQ = useQuery({ queryKey: ['admin', 'stats'], queryFn: getAdminStats, refetchInterval: 60_000 })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })

  const stats = statsQ.data
  const active = stats ? stats.byStatus.PENDING + stats.byStatus.IN_TRANSIT + stats.byStatus.OUT_FOR_DELIVERY : undefined
  const suspended = (orgsQ.data ?? []).filter((o) => !o.active).length

  const del = useMutation({
    mutationFn: (o: Organization) => deleteOrg(o.id),
    onSuccess: (_, o) => { toast(`${o.name} deleted`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  const nav: NavItem<Tab>[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'Platform' },
    { id: 'orgs', label: 'Companies', icon: Building2, badge: suspended || undefined, section: 'Platform' },
    { id: 'orders', label: 'All orders', icon: Package, section: 'Platform' },
  ]
  const titles: Record<Tab, string> = { overview: 'Platform overview', orgs: 'Companies', orders: 'All orders' }
  const orgs = orgsQ.data ?? []
  const totalStatus = stats ? STATUS_ORDER.reduce((n, st) => n + stats.byStatus[st], 0) : 0
  const panels: PanelSpec[] = tab === 'overview' ? [
    { id: 'a-companies', span: { lg: 3 }, content: <StatPanel icon={Building2} label="Companies" value={stats?.totalOrganizations} color="var(--accent)" hint={suspended ? `${suspended} suspended` : 'All active'} onClick={() => setParams({ tab: 'orgs' })} /> },
    { id: 'a-people', span: { lg: 3 }, content: <StatPanel icon={Users} label="Employees" value={stats?.totalUsers} color="var(--accent-2)" hint="Across all companies" /> },
    { id: 'a-orders', span: { lg: 3 }, content: <StatPanel icon={Package} label="Total orders" value={stats?.totalOrders} color="var(--accent-3)" hint={stats && `${stats.createdLast7Days} created this week`} onClick={() => setParams({ tab: 'orders' })} /> },
    { id: 'a-active', span: { lg: 3 }, content: <StatPanel icon={Truck} label="Active shipments" value={active} color="var(--accent-4)" hint={stats && `${stats.byStatus.DELIVERED} delivered in total`} /> },
    {
      id: 'a-status', span: { lg: 7, md: 2 }, content: (
        <div className="p-5">
          <PanelHeader title="Orders by status" subtitle={`${totalStatus} orders on the platform`} />
          {!stats ? <SkeletonList count={2} /> : (
            <ProgressRows rows={STATUS_ORDER.map((st) => ({ label: STATUS[st].label, value: stats.byStatus[st], color: STATUS_COLOR[st], display: `${totalStatus ? Math.round((stats.byStatus[st] / totalStatus) * 100) : 0}% · ${stats.byStatus[st]}` }))} />
          )}
        </div>
      ),
    },
    {
      id: 'a-biggest', span: { lg: 5, md: 2 }, content: (
        <div className="p-5">
          <PanelHeader title="Biggest companies" subtitle="By number of orders"
            right={<button className="text-xs font-semibold text-blue-300 hover:text-blue-200" onClick={() => setParams({ tab: 'orgs' })}>Manage</button>} />
          <ul className="divide-y divide-white/[.05]">
            {[...orgs].sort((x, y) => y.orderCount - x.orderCount).slice(0, 5).map((o) => (
              <li key={o.id} className="flex items-center gap-3 py-2.5 text-sm">
                <Avatar name={o.name} size="sm" muted={!o.active} />
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{o.name}</span>
                {!o.active && <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">Suspended</span>}
                <span className="text-xs text-slate-400 tabular">{o.employeeCount} people · {o.orderCount} orders</span>
              </li>
            ))}
            {!orgs.length && <li className="py-8 text-center text-sm text-slate-400">No companies yet.</li>}
          </ul>
        </div>
      ),
    },
  ] : tab === 'orgs' ? [
    {
      id: 'a-orgs', span: { lg: 12, md: 2 }, hover: false, content: (
        <div className="p-4 sm:p-5">
          <OrgsTab
            orgs={orgsQ.data} loading={orgsQ.isLoading} error={orgsQ.error}
            onCreate={() => setDialog({ kind: 'create' })}
            onEdit={(org) => setDialog({ kind: 'edit', org })}
            onPeople={(org) => setDialog({ kind: 'people', org })}
            onSettings={(org) => setDialog({ kind: 'settings', org })}
            onDelete={(org) => setDialog({ kind: 'delete', org })}
          />
        </div>
      ),
    },
  ] : [
    { id: 'a-all-orders', span: { lg: 12, md: 2 }, hover: false, content: <div className="p-4 sm:p-5"><OrdersTab orgs={orgs} query={ordersQ} /></div> },
  ]

  return (
    <AppShell
      nav={nav}
      active={tab}
      onNavigate={(t) => setParams(t === 'overview' ? {} : { tab: t })}
      workspace="Super Admin"
      title={titles[tab]}
      subtitle={tab === 'overview' ? new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : tab === 'orgs' ? `${orgs.length} companies${suspended ? ` · ${suspended} suspended` : ''}` : `${ordersQ.data?.length ?? 0} orders across all companies`}
      notifications={false}
      actions={
        <button onClick={refresh} className="glass hidden h-10 w-10 items-center justify-center text-slate-500 hover:text-slate-900 sm:flex" title="Refresh" aria-label="Refresh">
          <RefreshCw className={`h-[18px] w-[18px] ${ordersQ.isFetching || orgsQ.isFetching ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <BentoStage pageKey={tab} panels={panels} />

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <OrgFormModal org={dialog.kind === 'edit' ? dialog.org : undefined} onClose={() => setDialog(null)} onSaved={(msg) => { toast(msg); refresh() }} />
      )}
      {dialog?.kind === 'people' && <PeopleModal org={dialog.org} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'settings' && <SettingsModal org={dialog.org} onClose={() => setDialog(null)} onSaved={(msg) => { toast(msg); refresh() }} />}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Delete company?"
        message={dialog?.kind === 'delete' && (
          <>
            All <b>{dialog.org.employeeCount}</b> employee accounts of <b>{dialog.org.name}</b> lose access immediately.
            {dialog.org.orderCount > 0 && <> All <b>{dialog.org.orderCount}</b> of its orders and their tracking links will be deleted too.</>} This can't be undone.
            <span className="mt-2 block text-slate-500">To stop them temporarily instead, suspend the company in its settings.</span>
          </>
        )}
        onConfirm={() => dialog?.kind === 'delete' && del.mutate(dialog.org)}
      />
    </AppShell>
  )
}

const FEATURE_INFO: Record<Feature, { label: string; description: string; icon: LucideIcon }> = {
  CHAT: { label: 'Internal chat', description: 'General channel, groups and direct messages', icon: MessagesSquare },
  ANNOUNCEMENTS: { label: 'Announcements', description: 'Admin-only announcements channel with notifications', icon: Megaphone },
  POLLS: { label: 'Polls', description: 'Create polls in chat and vote', icon: BarChart3 },
  TEAMS: { label: 'Teams', description: 'Group employees, team chats and team orders', icon: UsersRound },
  INTERNAL_NOTES: { label: 'Internal notes', description: 'Company-only notes on orders', icon: Lock },
  ANALYTICS: { label: 'Analytics', description: 'Overview dashboard with charts and KPIs', icon: LayoutDashboard },
  EXPORT: { label: 'CSV export', description: 'Download order lists (hides the button in the app)', icon: Download },
}

/** What a company may use: suspend / reactivate, employee limit, feature switches. */
function SettingsModal({ org, onClose, onSaved }: { org: Organization; onClose: () => void; onSaved: (msg: string) => void }) {
  const [active, setActive] = useState(org.active)
  const [limit, setLimit] = useState(org.maxEmployees?.toString() ?? '')
  const [features, setFeatures] = useState<Set<Feature>>(new Set(org.features))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toggle = (f: Feature) => setFeatures((s) => { const n = new Set(s); if (n.has(f)) n.delete(f); else n.add(f); return n })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await updateOrgSettings(org.id, { active, maxEmployees: limit ? Number(limit) : null, features: ALL_FEATURES.filter((f) => features.has(f)) })
      onSaved(active === org.active ? `${org.name} settings saved` : active ? `${org.name} reactivated` : `${org.name} suspended — its people are signed out`)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Company settings" subtitle={org.name} size="lg">
      <form onSubmit={submit} className="space-y-6 p-5">
        {error && <ErrorBanner message={error} />}
        <div className={`flex items-center gap-4 rounded-2xl border p-4 transition-colors ${active ? 'border-emerald-200 bg-emerald-50/60' : 'border-red-200 bg-red-50/60'}`}>
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
            {active ? <ShieldCheck className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
          </span>
          <div className="flex-1">
            <p className="font-semibold text-slate-900">{active ? 'Company is active' : 'Company is suspended'}</p>
            <p className="text-xs text-slate-500">{active ? 'Its employees can sign in and work normally.' : 'Nobody can sign in; open sessions end immediately. Data is kept.'}</p>
          </div>
          <Switch checked={active} onChange={setActive} label="Company active" />
        </div>

        <div>
          <h4 className="mb-1 text-sm font-semibold text-slate-900">Features</h4>
          <p className="mb-3 text-xs text-slate-500">Switched-off features disappear from the company's app and their API calls are refused.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {ALL_FEATURES.map((f) => {
              const { label, description, icon: Icon } = FEATURE_INFO[f]
              const on = features.has(f)
              return (
                <label key={f} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${on ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300'}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${on ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}><Icon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{label}</span>
                    <span className="block text-xs text-slate-500">{description}</span>
                  </span>
                  <Switch checked={on} onChange={() => toggle(f)} label={label} />
                </label>
              )
            })}
          </div>
        </div>

        <div className="max-w-xs">
          <label className="label" htmlFor="s-limit">Employee limit</label>
          <input id="s-limit" type="number" min={1} className="input" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Unlimited" />
          <p className="mt-1 text-xs text-slate-400">Active accounts allowed. They have {org.employeeCount} now. Leave empty for no limit.</p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className={active ? 'btn-primary' : 'btn-danger'} disabled={busy}>{busy ? 'Saving…' : active ? 'Save settings' : 'Save & suspend'}</button>
        </div>
      </form>
    </Modal>
  )
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => { e.preventDefault(); onChange(!checked) }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(.2,.9,.3,1.2)] ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  )
}

function OrgsTab({
  orgs, loading, error, onCreate, onEdit, onPeople, onSettings, onDelete,
}: {
  orgs?: Organization[]
  loading: boolean
  error: unknown
  onCreate: () => void
  onEdit: (o: Organization) => void
  onPeople: (o: Organization) => void
  onSettings: (o: Organization) => void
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
        <SkeletonList count={4} grid />
      ) : error ? (
        <ErrorBanner message={errorMessage(error)} />
      ) : !orgs?.length ? (
        <EmptyState icon={Building2} title="No companies yet">Add a logistics company. You'll create its first admin account, who can then add their own employees.</EmptyState>
      ) : list.length === 0 ? (
        <EmptyState icon={Building2} title="No matching companies" />
      ) : (
        <div className="stagger grid gap-3 md:grid-cols-2">
          {list.map((org) => (
            <div key={org.id} className={`card card-hover flex items-center gap-4 p-4 ${org.active ? '' : 'border-red-200 bg-red-50/30'}`}>
              <Avatar name={org.name} size="lg" muted={!org.active} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate font-semibold text-slate-800">
                  {org.name}
                  {!org.active && <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Suspended</span>}
                  {org.features.length < ALL_FEATURES.length && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">{org.features.length}/{ALL_FEATURES.length} features</span>}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {[org.contactEmail, org.phone].filter(Boolean).join(' · ') || 'No contact details'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  <b className="text-slate-600">{org.employeeCount}</b>{org.maxEmployees ? `/${org.maxEmployees}` : ''} employees · <b className="text-slate-600">{org.orderCount}</b> orders · <b className="text-slate-600">{org.activeOrderCount}</b> active · since {new Date(org.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="flex shrink-0">
                <button className="btn-ghost p-2" onClick={() => onEdit(org)} title="Edit" aria-label={`Edit ${org.name}`}><Pencil className="h-4 w-4" /></button>
                <button className="btn-ghost p-2" onClick={() => onSettings(org)} title="Settings & features" aria-label={`Settings for ${org.name}`}><Settings2 className="h-4 w-4" /></button>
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
        <SkeletonList count={4} grid />
      ) : query.error ? (
        <ErrorBanner message={errorMessage(query.error)} />
      ) : visible.length === 0 ? (
        <EmptyState icon={Package} title={orders.length ? 'No matching orders' : 'No orders yet'} />
      ) : (
        <div className="stagger space-y-2">{visible.map((o) => <OrderCard key={o.id} order={o} showOrg />)}</div>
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
