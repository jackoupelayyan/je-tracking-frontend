import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { KeyRound, MessageSquare, Package, Pencil, Trash2, UserPlus, Users } from 'lucide-react'
import {
  createEmployee, deleteEmployee, errorMessage, resetEmployeePassword, updateEmployee,
  type Employee, type OrgRole, type Team,
} from '../../api/client'
import TeamsSection from './TeamsSection'
import { useToast } from '../../components/Toast'
import Modal, { ConfirmModal } from '../../components/Modal'
import ResetPasswordModal, { generatePassword } from '../../components/ResetPasswordModal'
import Avatar from '../../components/Avatar'
import { CopyButton, EmptyState, ErrorBanner, SkeletonList } from '../../components/ui'
import { ORG_ROLES, ROLE_META } from '../../lib/roles'
import { timeAgo } from '../../lib/format'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'password' | 'delete'; emp: Employee } | null

export default function TeamTab(props: {
  team: Employee[]
  teams: Team[]
  teamsEnabled: boolean
  chatEnabled: boolean
  teamsLoading: boolean
  teamsError: unknown
  loading: boolean
  error: unknown
  canManage: boolean
  myId?: string
  /** Omitted for drivers, who only see their own orders. */
  onViewOrders?: (employeeId: string) => void
  onViewTeamOrders?: (teamId: string) => void
  onMessage?: (employeeId: string) => void
  onOpenChat: (teamId: string) => void
}) {
  const [view, setView] = useState<'people' | 'teams'>('people')
  return (
    <div>
      <div className={`mb-5 grid w-fit grid-cols-2 gap-1 rounded-xl bg-slate-200/60 p-1 text-sm font-medium ${props.teamsEnabled ? '' : 'hidden'}`}>
        <button onClick={() => setView('people')} className={`rounded-lg px-4 py-1.5 ${view === 'people' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
          People ({props.team.filter((e) => e.active).length})
        </button>
        <button onClick={() => setView('teams')} className={`rounded-lg px-4 py-1.5 ${view === 'teams' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>
          Teams ({props.teams.length})
        </button>
      </div>
      {view === 'people' || !props.teamsEnabled ? (
        <PeopleSection {...props} />
      ) : (
        <TeamsSection
          teams={props.teams}
          employees={props.team}
          loading={props.teamsLoading}
          error={props.teamsError}
          canManage={props.canManage}
          onViewOrders={props.onViewTeamOrders}
          onOpenChat={props.chatEnabled ? props.onOpenChat : undefined}
        />
      )}
    </div>
  )
}

function PeopleSection({
  team, loading, error, canManage, myId, onViewOrders, onMessage,
}: {
  team: Employee[]
  loading: boolean
  error: unknown
  canManage: boolean
  myId?: string
  onViewOrders?: (employeeId: string) => void
  onMessage?: (employeeId: string) => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<OrgRole | 'ALL'>('ALL')
  const [showInactive, setShowInactive] = useState(false)
  const refresh = () => qc.invalidateQueries({ queryKey: ['org'] })

  const q = search.trim().toLowerCase()
  const list = team.filter((e) =>
    (roleFilter === 'ALL' || e.role === roleFilter) &&
    (showInactive || e.active) &&
    (!q || [e.fullName, e.username, e.email, e.phone].some((v) => v?.toLowerCase().includes(q))),
  )
  const inactiveCount = team.filter((e) => !e.active).length

  const del = useMutation({
    mutationFn: (e: Employee) => deleteEmployee(e.id),
    onSuccess: (_, e) => { toast(`${e.fullName} removed`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  const toggleActive = useMutation({
    mutationFn: (e: Employee) => updateEmployee(e.id, { fullName: e.fullName, email: e.email ?? undefined, phone: e.phone ?? undefined, role: e.role, active: !e.active }),
    onSuccess: (e) => { toast(e.active ? `${e.fullName} reactivated` : `${e.fullName} deactivated and signed out`); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['ALL', ...ORG_ROLES] as const).map((r) => {
          const n = team.filter((e) => e.active && (r === 'ALL' || e.role === r)).length
          return (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`card card-hover p-3 text-left ${roleFilter === r ? 'ring-2 ring-blue-500' : ''}`}
            >
              <p className="text-xs text-slate-500">{r === 'ALL' ? 'Active employees' : `${ROLE_META[r].label}s`}</p>
              <p className="text-2xl font-bold tabular-nums">{n}</p>
            </button>
          )
        })}
      </div>

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input type="search" className="input flex-1" placeholder="Search by name, username, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search employees" />
        {inactiveCount > 0 && (
          <label className="flex items-center gap-2 text-sm whitespace-nowrap text-slate-600">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="h-4 w-4 rounded" />
            Show deactivated ({inactiveCount})
          </label>
        )}
        {canManage && (
          <button className="btn-primary" onClick={() => setDialog({ kind: 'create' })}><UserPlus className="h-4 w-4" /> Add employee</button>
        )}
      </div>

      {loading ? (
        <SkeletonList count={4} grid />
      ) : error ? (
        <ErrorBanner message={errorMessage(error)} />
      ) : list.length === 0 ? (
        <EmptyState icon={Users} title={team.length ? 'No matching employees' : 'No employees yet'}>
          {canManage && !team.length && 'Add dispatchers and drivers so they can sign in with their own accounts.'}
        </EmptyState>
      ) : (
        <div className="stagger grid gap-3 md:grid-cols-2">
          {list.map((emp) => (
            <div key={emp.id} className={`card card-hover flex gap-3 p-4 ${emp.active ? '' : 'opacity-60'}`}>
              <Avatar name={emp.fullName} size="lg" muted={!emp.active} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="truncate font-semibold text-slate-800">{emp.fullName}</p>
                  {emp.id === myId && <span className="text-xs text-slate-400">(you)</span>}
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_META[emp.role].badge}`}>{ROLE_META[emp.role].label}</span>
                  {!emp.active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">Deactivated</span>}
                </div>
                <p className="truncate text-xs text-slate-500">
                  @{emp.username}{emp.phone && <> · {emp.phone}</>}{emp.email && <> · {emp.email}</>}
                </p>
                {emp.teams.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {emp.teams.map((t) => <span key={t.id} className="rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-medium text-violet-700">{t.name}</span>)}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span><b className="text-slate-700 tabular-nums">{emp.activeAssigned}</b> active</span>
                  <span><b className="text-slate-700 tabular-nums">{emp.delivered}</b> delivered</span>
                  <span><b className="text-slate-700 tabular-nums">{emp.updatesPosted}</b> updates</span>
                  <span className="text-slate-400">{emp.lastLoginAt ? `Last sign-in ${timeAgo(emp.lastLoginAt)}` : 'Never signed in'}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  {onMessage && emp.id !== myId && emp.active && (
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => onMessage(emp.id)}>
                      <MessageSquare className="h-3.5 w-3.5" /> Message
                    </button>
                  )}
                  {onViewOrders && (
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => onViewOrders(emp.id)}>
                      <Package className="h-3.5 w-3.5" /> Their orders
                    </button>
                  )}
                  {canManage && (
                    <>
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setDialog({ kind: 'edit', emp })}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                      <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setDialog({ kind: 'password', emp })}><KeyRound className="h-3.5 w-3.5" /> Password</button>
                      {emp.id !== myId && (
                        <>
                          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => toggleActive.mutate(emp)} disabled={toggleActive.isPending}>
                            {emp.active ? 'Deactivate' : 'Reactivate'}
                          </button>
                          <button className="btn-ghost px-2 py-1 text-xs hover:text-red-600" onClick={() => setDialog({ kind: 'delete', emp })}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <EmployeeFormModal
          emp={dialog.kind === 'edit' ? dialog.emp : undefined}
          isSelf={dialog.kind === 'edit' && dialog.emp.id === myId}
          onClose={() => setDialog(null)}
          onSaved={(msg) => { toast(msg); refresh() }}
        />
      )}
      {dialog?.kind === 'password' && (
        <ResetPasswordModal
          name={dialog.emp.fullName}
          username={dialog.emp.username}
          onClose={() => setDialog(null)}
          onSubmit={async (pw) => { await resetEmployeePassword(dialog.emp.id, pw); toast(`Password reset for ${dialog.emp.fullName}`) }}
        />
      )}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Remove employee?"
        confirmLabel="Remove"
        message={dialog?.kind === 'delete' && (
          <>
            <b>{dialog.emp.fullName}</b> (@{dialog.emp.username}) loses access immediately.
            {dialog.emp.activeAssigned > 0 && <> Their <b>{dialog.emp.activeAssigned}</b> active orders become unassigned.</>} Orders and history they worked on are kept.
            <span className="mt-2 block text-slate-500">To keep their name on past work, deactivate them instead.</span>
          </>
        )}
        onConfirm={() => dialog?.kind === 'delete' && del.mutate(dialog.emp)}
      />
    </div>
  )
}

function EmployeeFormModal({ emp, isSelf, onClose, onSaved }: { emp?: Employee; isSelf: boolean; onClose: () => void; onSaved: (msg: string) => void }) {
  const [form, setForm] = useState({
    fullName: emp?.fullName ?? '', username: emp?.username ?? '', password: emp ? '' : generatePassword(),
    email: emp?.email ?? '', phone: emp?.phone ?? '', role: (emp?.role ?? 'DRIVER') as OrgRole,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const common = { fullName: form.fullName, email: form.email.trim() || undefined, phone: form.phone.trim() || undefined, role: form.role }
    try {
      if (emp) {
        await updateEmployee(emp.id, { ...common, active: emp.active })
        onSaved(`${form.fullName} saved`)
      } else {
        await createEmployee({ ...common, username: form.username.trim(), password: form.password })
        onSaved(`${form.fullName} added. Share their username and password with them.`)
      }
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={emp ? 'Edit employee' : 'Add employee'} subtitle={emp && `@${emp.username}`}>
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <span className="label">Role</span>
          <div className="space-y-2">
            {ORG_ROLES.map((r) => (
              <label
                key={r}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${form.role === r ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500' : 'border-slate-200 hover:border-slate-300'} ${isSelf ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input type="radio" name="role" value={r} checked={form.role === r} onChange={() => setForm((f) => ({ ...f, role: r }))} disabled={isSelf} className="mt-0.5" />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">{ROLE_META[r].label}</span>
                  <span className="block text-xs text-slate-500">{ROLE_META[r].description}</span>
                </span>
              </label>
            ))}
          </div>
          {isSelf && <p className="mt-1 text-xs text-slate-400">You can't change your own role.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="e-name">Full name *</label>
            <input id="e-name" className="input" value={form.fullName} onChange={set('fullName')} required maxLength={120} placeholder="Dana Driver" />
          </div>
          <div>
            <label className="label" htmlFor="e-phone">Phone</label>
            <input id="e-phone" type="tel" className="input" value={form.phone} onChange={set('phone')} maxLength={40} />
          </div>
          <div>
            <label className="label" htmlFor="e-email">Email</label>
            <input id="e-email" type="email" className="input" value={form.email} onChange={set('email')} />
          </div>
          {!emp && (
            <>
              <div>
                <label className="label" htmlFor="e-user">Username *</label>
                <input id="e-user" className="input" value={form.username} onChange={set('username')} required pattern="[a-zA-Z0-9_.\-]{3,40}" title="3-40 letters, digits, '.', '_' or '-'" autoComplete="off" placeholder="dana.d" />
              </div>
              <div>
                <label className="label" htmlFor="e-pw">Temporary password *</label>
                <div className="flex gap-1">
                  <input id="e-pw" className="input font-mono" value={form.password} onChange={set('password')} required minLength={8} autoComplete="off" />
                  <CopyButton text={form.password} className="btn-secondary shrink-0 px-3" title="Copy password" />
                </div>
              </div>
            </>
          )}
        </div>
        {!emp && <p className="text-xs text-slate-400">They can change their password after signing in.</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : emp ? 'Save' : 'Add employee'}</button>
      </form>
    </Modal>
  )
}
