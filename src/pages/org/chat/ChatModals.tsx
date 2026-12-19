import { useEffect, useState, type FormEvent } from 'react'
import { Pin, Plus, X } from 'lucide-react'
import {
  createGroup, createPoll, errorMessage, getPinned, updateGroup,
  type Channel, type ChatMessage, type Employee,
} from '../../../api/client'
import Modal from '../../../components/Modal'
import Avatar from '../../../components/Avatar'
import { ErrorBanner, Spinner } from '../../../components/ui'
import { ROLE_META } from '../../../lib/roles'

export function PeoplePicker({
  people, selected, onToggle, single = false, onPick,
}: {
  people: Employee[]
  selected?: Set<string>
  onToggle?: (id: string) => void
  single?: boolean
  onPick?: (id: string) => void
}) {
  const [q, setQ] = useState('')
  const list = people.filter((e) => !q || e.fullName.toLowerCase().includes(q.toLowerCase()) || e.username.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <input autoFocus={single} className="input mb-2" placeholder="Search people…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
      <ul className="scrollbar-thin max-h-64 overflow-y-auto rounded-xl border border-slate-200">
        {list.map((e) => (
          <li key={e.id} className="border-b border-slate-100 last:border-0">
            <button type="button" onClick={() => (single ? onPick?.(e.id) : onToggle?.(e.id))}
              className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-slate-50">
              {!single && (
                <span className={`flex h-4 w-4 items-center justify-center rounded border ${selected?.has(e.id) ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300'}`}>
                  {selected?.has(e.id) && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2.5 6.5l2.2 2.2 4.8-5.2" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>}
                </span>
              )}
              <Avatar name={e.fullName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{e.fullName}</span>
                <span className="block truncate text-xs text-slate-400">@{e.username} · {ROLE_META[e.role].label}</span>
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-400">No one found</li>}
      </ul>
    </div>
  )
}

export function GroupModal({ channel, people, myId, onClose, onSaved }: {
  channel?: Channel
  people: Employee[]
  myId?: string
  onClose: () => void
  onSaved: (c: Channel) => void
}) {
  const [name, setName] = useState(channel?.name ?? '')
  const [description, setDescription] = useState(channel?.description ?? '')
  const [members, setMembers] = useState<Set<string>>(new Set(channel?.members.map((m) => m.id).filter((id) => id !== myId) ?? []))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const toggle = (id: string) => setMembers((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!members.size) return setError('Add at least one person')
    setBusy(true)
    setError('')
    try {
      const data = { name, description: description.trim() || undefined, memberIds: [...members] }
      onSaved(channel ? await updateGroup(channel.id, data) : await createGroup(data))
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={channel ? 'Edit group' : 'New group'} subtitle="Only members can see a group's messages">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="g-name">Group name *</label>
          <input id="g-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Weekend crew" />
        </div>
        <div>
          <label className="label" htmlFor="g-desc">Description</label>
          <input id="g-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="What's this group for?" />
        </div>
        <div>
          <span className="label">Members ({members.size + 1} including you)</span>
          {members.size > 0 && (
            <div className="mb-2 flex flex-wrap gap-1">
              {people.filter((p) => members.has(p.id)).map((p) => (
                <span key={p.id} className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-blue-50 py-0.5 pr-1 pl-0.5 text-xs text-blue-700">
                  <Avatar name={p.fullName} size="xs" />{p.fullName}
                  <button type="button" onClick={() => toggle(p.id)} className="rounded-full p-0.5 hover:bg-blue-100" aria-label={`Remove ${p.fullName}`}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
          <PeoplePicker people={people.filter((p) => p.id !== myId && p.active)} selected={members} onToggle={toggle} />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : channel ? 'Save group' : 'Create group'}</button>
      </form>
    </Modal>
  )
}

export function PollModal({ channelId, onClose, onCreated }: { channelId: string; onClose: () => void; onCreated: (m: ChatMessage) => void }) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState(['', ''])
  const [multiple, setMultiple] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      onCreated(await createPoll(channelId, { question, options: options.filter((o) => o.trim()), multipleChoice: multiple }))
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Create a poll" size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="p-q">Question *</label>
          <input id="p-q" className="input" value={question} onChange={(e) => setQuestion(e.target.value)} required maxLength={300} placeholder="Which day works for the team meeting?" autoFocus />
        </div>
        <div>
          <span className="label">Options</span>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="animate-pop-in flex gap-2">
                <input className="input" value={o} maxLength={200} placeholder={`Option ${i + 1}`} aria-label={`Option ${i + 1}`}
                  onChange={(e) => setOptions((list) => list.map((x, j) => (j === i ? e.target.value : x)))} />
                {options.length > 2 && (
                  <button type="button" className="btn-ghost px-2" aria-label={`Remove option ${i + 1}`} onClick={() => setOptions((list) => list.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                )}
              </div>
            ))}
          </div>
          {options.length < 10 && (
            <button type="button" className="mt-2 flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800" onClick={() => setOptions((l) => [...l, ''])}>
              <Plus className="h-4 w-4" /> Add option
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} className="h-4 w-4 rounded" />
          Allow picking more than one
        </label>
        <button className="btn-primary w-full py-3" disabled={busy || options.filter((o) => o.trim()).length < 2}>{busy ? 'Creating…' : 'Create poll'}</button>
      </form>
    </Modal>
  )
}

export function PinnedModal({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const [pins, setPins] = useState<ChatMessage[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { getPinned(channel.id).then(setPins).catch((e) => setError(errorMessage(e))) }, [channel.id])
  return (
    <Modal open onClose={onClose} title="Pinned messages" subtitle={channel.name}>
      {error ? <div className="p-5"><ErrorBanner message={error} /></div> : !pins ? (
        <div className="flex justify-center p-8"><Spinner /></div>
      ) : pins.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-400"><Pin className="mx-auto mb-2 h-6 w-6 text-slate-200" />Nothing pinned yet. Hover a message and press the pin.</p>
      ) : (
        <ul className="stagger divide-y divide-slate-100">
          {pins.map((m) => (
            <li key={m.id} className="flex gap-3 px-5 py-3">
              <Avatar name={m.authorName ?? '?'} size="sm" muted={!m.authorName} />
              <div className="min-w-0">
                <p className="text-xs text-slate-400"><b className="text-slate-600">{m.authorName ?? 'Former employee'}</b> · {new Date(m.createdAt).toLocaleString()}</p>
                <p className="text-sm whitespace-pre-wrap text-slate-800">{m.poll ? `📊 ${m.poll.question}` : m.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
