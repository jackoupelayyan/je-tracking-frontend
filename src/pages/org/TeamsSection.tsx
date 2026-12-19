import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MessagesSquare, Package, Pencil, Plus, Trash2, UsersRound } from 'lucide-react'
import { createTeam, deleteTeam, errorMessage, updateTeam, type Employee, type Team } from '../../api/client'
import { useToast } from '../../components/Toast'
import Modal, { ConfirmModal } from '../../components/Modal'
import Avatar from '../../components/Avatar'
import { EmptyState, ErrorBanner, Spinner } from '../../components/ui'
import { ROLE_META } from '../../lib/roles'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'delete'; team: Team } | null

/** Groups of employees inside the company: regions, shifts, departments… */
export default function TeamsSection({
  teams, employees, loading, error, canManage, onViewOrders, onOpenChat,
}: {
  teams: Team[]
  employees: Employee[]
  loading: boolean
  error: unknown
  canManage: boolean
  onViewOrders?: (teamId: string) => void
  onOpenChat: (teamId: string) => void
}) {
  const qc = useQueryClient()
  const toast = useToast()
  const [dialog, setDialog] = useState<Dialog>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['org'] })

  const del = useMutation({
    mutationFn: (t: Team) => deleteTeam(t.id),
    onSuccess: (_, t) => { toast(`Team ${t.name} deleted`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  if (loading) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
  if (error) return <ErrorBanner message={errorMessage(error)} />

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Group people by region, shift or department. Each team gets its own chat, and orders can be given to a team.</p>
        {canManage && <button className="btn-primary shrink-0" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> New team</button>}
      </div>
      {teams.length === 0 ? (
        <EmptyState icon={UsersRound} title="No teams yet">
          {canManage ? 'Create a team like "North region" or "Night shift" and add people to it.' : 'Your company admin can create teams.'}
        </EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {teams.map((t) => (
            <div key={t.id} className="card flex flex-col p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600"><UsersRound className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-800">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.members.length} members · {t.activeOrders} active orders</p>
                  {t.description && <p className="mt-1 text-sm text-slate-600">{t.description}</p>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {t.members.slice(0, 8).map((m) => (
                  <span key={m.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pr-2 pl-0.5 text-xs text-slate-600">
                    <Avatar name={m.fullName} size="xs" /> {m.fullName}
                  </span>
                ))}
                {t.members.length > 8 && <span className="px-1 py-0.5 text-xs text-slate-400">+{t.members.length - 8} more</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => onOpenChat(t.id)}><MessagesSquare className="h-3.5 w-3.5" /> Chat</button>
                {onViewOrders && <button className="btn-ghost px-2 py-1 text-xs" onClick={() => onViewOrders(t.id)}><Package className="h-3.5 w-3.5" /> Orders</button>}
                {canManage && (
                  <>
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setDialog({ kind: 'edit', team: t })}><Pencil className="h-3.5 w-3.5" /> Edit</button>
                    <button className="btn-ghost px-2 py-1 text-xs hover:text-red-600" onClick={() => setDialog({ kind: 'delete', team: t })}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {(dialog?.kind === 'create' || dialog?.kind === 'edit') && (
        <TeamFormModal
          team={dialog.kind === 'edit' ? dialog.team : undefined}
          employees={employees}
          onClose={() => setDialog(null)}
          onSaved={(msg) => { toast(msg); refresh() }}
        />
      )}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Delete team?"
        message={dialog?.kind === 'delete' && (
          <>The team <b>{dialog.team.name}</b> and its chat history will be deleted. Its people and orders are kept{dialog.team.activeOrders > 0 && <> ({dialog.team.activeOrders} active orders will have no team)</>}.</>
        )}
        onConfirm={() => dialog?.kind === 'delete' && del.mutate(dialog.team)}
      />
    </div>
  )
}

function TeamFormModal({ team, employees, onClose, onSaved }: { team?: Team; employees: Employee[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [name, setName] = useState(team?.name ?? '')
  const [description, setDescription] = useState(team?.description ?? '')
  const [members, setMembers] = useState<Set<string>>(new Set(team?.members.map((m) => m.id) ?? []))
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const people = employees.filter((e) => (e.active || members.has(e.id)) && (!q || e.fullName.toLowerCase().includes(q.toLowerCase())))
  const toggle = (id: string) => setMembers((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    const data = { name, description: description.trim() || undefined, memberIds: [...members] }
    try {
      if (team) await updateTeam(team.id, data)
      else await createTeam(data)
      onSaved(team ? `${name} saved` : `Team ${name} created`)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={team ? 'Edit team' : 'New team'}>
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="t-name">Team name *</label>
          <input id="t-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="North region" />
        </div>
        <div>
          <label className="label" htmlFor="t-desc">Description</label>
          <input id="t-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="Deliveries north of the river" />
        </div>
        <div>
          <span className="label">Members ({members.size})</span>
          <input className="input mb-2" placeholder="Search people…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
          <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
            {people.map((e) => (
              <li key={e.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                  <input type="checkbox" checked={members.has(e.id)} onChange={() => toggle(e.id)} className="h-4 w-4 rounded" />
                  <Avatar name={e.fullName} size="sm" muted={!e.active} />
                  <span className="min-w-0 flex-1 truncate text-sm">{e.fullName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${ROLE_META[e.role].badge}`}>{ROLE_META[e.role].label}</span>
                </label>
              </li>
            ))}
            {people.length === 0 && <li className="px-3 py-4 text-center text-sm text-slate-400">No one found</li>}
          </ul>
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : team ? 'Save team' : 'Create team'}</button>
      </form>
    </Modal>
  )
}
