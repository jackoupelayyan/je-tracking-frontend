import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, BarChart3, CornerUpLeft, Hash, LogOut, Megaphone, MessageSquarePlus, MessagesSquare, MoreHorizontal,
  Pencil, Pin, PinOff, Plus, Send, SmilePlus, Trash2, Users, UsersRound, X,
} from 'lucide-react'
import {
  deleteGroup, deleteMessage, editMessage, errorMessage, getChannels, getMessages, leaveGroup, markChannelRead, openDirect,
  pinMessage, postMessage, toggleReaction,
  type Channel, type ChatMessage, type Employee,
} from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'
import Modal, { ConfirmModal } from '../../components/Modal'
import Avatar from '../../components/Avatar'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui'
import MessageBody from './chat/MessageBody'
import PollCard from './chat/PollCard'
import { GroupModal, PeoplePicker, PinnedModal, PollModal } from './chat/ChatModals'

const POLL_MS = 3000
const QUICK_EMOJIS = ['👍', '❤️', '😂', '🎉', '😮', '🙏', '✅']
export const CHANNELS_KEY = ['org', 'chat', 'channels']

const SECTIONS: { label: string; types: Channel['type'][] }[] = [
  { label: 'Channels', types: ['ANNOUNCEMENT', 'GENERAL'] },
  { label: 'Teams', types: ['TEAM'] },
  { label: 'Groups', types: ['GROUP'] },
  { label: 'Direct messages', types: ['DIRECT'] },
]

export default function ChatTab({ team, myId }: { team: Employee[]; myId?: string }) {
  const [params, setParams] = useSearchParams()
  const qc = useQueryClient()
  const toast = useToast()
  const [dialog, setDialog] = useState<'direct' | 'group' | null>(null)
  const [newMenu, setNewMenu] = useState(false)
  const [filter, setFilter] = useState('')
  const channelsQ = useQuery({ queryKey: CHANNELS_KEY, queryFn: getChannels, refetchInterval: 10_000 })
  const channels = useMemo(() => channelsQ.data ?? [], [channelsQ.data])

  const selectedId = params.get('channel') ?? ''
  const select = useCallback((id: string) => setParams((p) => {
    const n = new URLSearchParams(p)
    n.set('tab', 'chat')
    if (id) n.set('channel', id); else n.delete('channel')
    return n
  }), [setParams])
  const selected = channels.find((c) => c.id === selectedId)

  // On a wide screen, open the first channel by default.
  // Only while Messages is the current page: during a page transition this view is still on screen
  // fading out, and must not pull the address back to the chat.
  const onChatPage = params.get('tab') === 'chat'
  useEffect(() => {
    if (onChatPage && !selectedId && channels.length && window.matchMedia('(min-width: 768px)').matches) {
      select((channels.find((c) => c.type === 'GENERAL') ?? channels[0]).id)
    }
  }, [channels, selectedId, select, onChatPage])

  const refreshChannels = () => qc.invalidateQueries({ queryKey: CHANNELS_KEY })

  const startDirect = async (userId: string) => {
    try {
      const ch = await openDirect(userId)
      setDialog(null)
      await refreshChannels()
      select(ch.id)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  if (channelsQ.isLoading) return <ChatSkeleton />
  if (channelsQ.error) return <ErrorBanner message={errorMessage(channelsQ.error)} />

  const shown = channels.filter((c) => !filter || c.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <div className="flex h-full overflow-hidden rounded-[18px]">
      <aside className={`w-full shrink-0 flex-col border-r border-white/[.06] bg-white/[.02] md:flex md:w-72 ${selected ? 'hidden' : 'flex'}`}>
        <div className="space-y-2 border-b border-slate-100 p-3">
          <div className="relative flex items-center justify-between">
            <h2 className="px-1 font-semibold text-slate-900">Messages</h2>
            <button className="btn-primary px-2.5 py-1.5 text-xs" onClick={() => setNewMenu((o) => !o)} aria-expanded={newMenu}>
              <Plus className="h-3.5 w-3.5" /> New
            </button>
            {newMenu && (
              <div className="animate-pop-in absolute top-full right-0 z-20 mt-1 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl" onMouseLeave={() => setNewMenu(false)}>
                <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { setNewMenu(false); setDialog('direct') }}>
                  <MessageSquarePlus className="h-4 w-4 text-slate-400" /> Direct message
                </button>
                <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { setNewMenu(false); setDialog('group') }}>
                  <UsersRound className="h-4 w-4 text-slate-400" /> New group
                </button>
              </div>
            )}
          </div>
          <input className="input py-2" placeholder="Find a conversation…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Find a conversation" />
        </div>
        <div className="scrollbar-thin flex-1 overflow-y-auto py-2">
          {SECTIONS.map(({ label, types }) => {
            const list = shown.filter((c) => types.includes(c.type))
            if (!list.length && label !== 'Direct messages') return null
            return (
              <div key={label} className="mb-3">
                <p className="px-4 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{label}</p>
                {!list.length && <button onClick={() => setDialog('direct')} className="px-4 py-1 text-xs text-blue-600 hover:underline">Start a conversation</button>}
                {list.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => select(c.id)}
                    className={`relative mx-2 flex w-[calc(100%-1rem)] items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${c.id === selectedId ? 'bg-white/[.08] ring-1 ring-white/10' : 'hover:bg-white/[.04]'}`}
                  >
                    <ChannelIcon channel={c} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-sm ${c.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>{c.name}</span>
                      <span className="block truncate text-xs text-slate-400">{preview(c, myId)}</span>
                    </span>
                    {c.unread > 0 && <span className="animate-bounce-in rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">{c.unread > 99 ? '99+' : c.unread}</span>}
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      </aside>

      <section className={`min-w-0 flex-1 flex-col ${selected ? 'flex' : 'hidden md:flex'}`}>
        {selected ? (
          <Conversation key={selected.id} channel={selected} myId={myId} team={team} onBack={() => select('')} onLeft={() => { select(''); refreshChannels() }} />
        ) : (
          <div className="m-auto p-6"><EmptyState icon={MessagesSquare} title="Pick a conversation">Talk with your whole company, a team, a group, or one colleague.</EmptyState></div>
        )}
      </section>

      {dialog === 'direct' && (
        <Modal open onClose={() => setDialog(null)} title="New direct message" size="sm">
          <div className="p-4"><PeoplePicker single people={team.filter((e) => e.id !== myId && e.active)} onPick={startDirect} /></div>
        </Modal>
      )}
      {dialog === 'group' && (
        <GroupModal people={team} myId={myId} onClose={() => setDialog(null)}
          onSaved={async (c) => { toast(`Group ${c.name} created`); await refreshChannels(); select(c.id) }} />
      )}
    </div>
  )
}

function preview(c: Channel, myId?: string) {
  const m = c.lastMessage
  if (!m) return c.type === 'ANNOUNCEMENT' ? 'Company news from admins' : 'No messages yet'
  const who = m.authorId === myId ? 'You' : m.authorName?.split(' ')[0] ?? 'Former employee'
  const text = m.deleted ? 'deleted a message' : m.poll ? `📊 ${m.poll.question}` : m.body
  return c.type === 'DIRECT' && m.authorId !== myId ? text : `${who}: ${text}`
}

function ChannelIcon({ channel, size = 'sm' }: { channel: Channel; size?: 'sm' | 'md' }) {
  if (channel.type === 'DIRECT') return <Avatar name={channel.name} size={size === 'md' ? 'md' : 'sm'} muted={!channel.directUser} />
  const map = {
    GENERAL: { icon: Hash, tone: 'bg-blue-100 text-blue-600' },
    ANNOUNCEMENT: { icon: Megaphone, tone: 'bg-amber-100 text-amber-600' },
    TEAM: { icon: Users, tone: 'bg-violet-100 text-violet-600' },
    GROUP: { icon: UsersRound, tone: 'bg-emerald-100 text-emerald-600' },
  } as const
  const { icon: Icon, tone } = map[channel.type]
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg ${tone} ${size === 'md' ? 'h-9 w-9' : 'h-7 w-7'}`}>
      <Icon className={size === 'md' ? 'h-5 w-5' : 'h-4 w-4'} />
    </span>
  )
}

function ChatSkeleton() {
  return (
    <div className="flex h-full overflow-hidden rounded-[18px]">
      <div className="hidden w-72 space-y-3 border-r border-slate-200 p-4 md:block">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="flex items-center gap-3"><Skeleton className="h-7 w-7" /><Skeleton className="h-3 flex-1" /></div>)}
      </div>
      <div className="flex-1 space-y-4 p-6">
        {Array.from({ length: 5 }, (_, i) => <div key={i} className={`flex ${i % 2 ? 'justify-end' : ''}`}><Skeleton className={`h-10 rounded-2xl ${i % 2 ? 'w-1/3' : 'w-1/2'}`} /></div>)}
      </div>
    </div>
  )
}

/** One open conversation: loads the latest page, polls for new and changed messages, marks them read. */
function Conversation({ channel, myId, team, onBack, onLeft }: { channel: Channel; myId?: string; team: Employee[]; onBack: () => void; onLeft: () => void }) {
  const { role, hasFeature } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [editing, setEditing] = useState<ChatMessage | null>(null)
  const [dialog, setDialog] = useState<'poll' | 'pins' | 'edit-group' | 'delete-group' | null>(null)
  const [menu, setMenu] = useState(false)
  const [mention, setMention] = useState<{ query: string; index: number } | null>(null)
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set())
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottom = useRef(true)
  const cursor = useRef<string | undefined>(undefined)

  // People who can be @mentioned here, and username → name for highlighting.
  const mentionable = useMemo(() => {
    const ids = channel.members.length ? new Set(channel.members.map((m) => m.id)) : null
    return team.filter((e) => e.active && e.id !== myId && (!ids || ids.has(e.id)))
  }, [channel.members, team, myId])
  const usernames = useMemo(() => new Map(team.map((e) => [e.username.toLowerCase(), e.fullName])), [team])

  const merge = useCallback((incoming: ChatMessage[], fresh = false) => {
    if (!incoming.length) return
    setMessages((prev) => {
      const byId = new Map(prev.map((m) => [m.id, m]))
      incoming.forEach((m) => byId.set(m.id, m))
      const next = [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      for (const m of incoming) if (!cursor.current || m.updatedAt > cursor.current) cursor.current = m.updatedAt
      return next
    })
    if (fresh) setFreshIds((s) => new Set([...s, ...incoming.map((m) => m.id)]))
  }, [])

  const markRead = useCallback(() => {
    markChannelRead(channel.id).then(() => qc.invalidateQueries({ queryKey: CHANNELS_KEY })).catch(() => {})
  }, [channel.id, qc])

  useEffect(() => {
    getMessages(channel.id)
      .then((page) => { merge(page.messages); setHasMore(page.hasMore); markRead() })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [channel.id, merge, markRead])

  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden || !cursor.current) return
      try {
        const page = await getMessages(channel.id, { since: cursor.current })
        if (page.messages.length) {
          const known = new Set(messages.map((m) => m.id))
          merge(page.messages, true)
          if (page.messages.some((m) => !known.has(m.id))) markRead()
        }
      } catch { /* the next tick retries */ }
    }, POLL_MS)
    return () => clearInterval(t)
  }, [channel.id, merge, markRead, messages])

  useLayoutEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTo({ top: el.scrollHeight, behavior: loading ? 'auto' : 'smooth' })
  }, [messages, loading])

  const onScroll = () => {
    const el = listRef.current
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  const loadOlder = async () => {
    const el = listRef.current
    const before = messages[0]?.createdAt
    if (!before || !el) return
    const prevHeight = el.scrollHeight
    stickToBottom.current = false
    const page = await getMessages(channel.id, { before })
    merge(page.messages)
    setHasMore(page.hasMore)
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - prevHeight })
  }

  const send = async () => {
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      if (editing) {
        merge([await editMessage(editing.id, body)])
        setEditing(null)
      } else {
        const msg = await postMessage(channel.id, body, replyTo?.id)
        stickToBottom.current = true
        merge([msg], true)
        setReplyTo(null)
        qc.invalidateQueries({ queryKey: CHANNELS_KEY })
      }
      setDraft('')
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const mentionMatches = mention ? mentionable.filter((e) =>
    e.username.toLowerCase().startsWith(mention.query.toLowerCase()) || e.fullName.toLowerCase().split(' ').some((p) => p.startsWith(mention.query.toLowerCase())),
  ).slice(0, 6) : []

  const insertMention = (e: Employee) => {
    if (!mention) return
    const before = draft.slice(0, mention.index)
    const after = draft.slice(mention.index + 1 + mention.query.length)
    setDraft(`${before}@${e.username} ${after}`)
    setMention(null)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const onDraftChange = (value: string, caret: number) => {
    setDraft(value)
    const m = /(^|\s)@([A-Za-z0-9_.-]*)$/.exec(value.slice(0, caret))
    setMention(m ? { query: m[2], index: caret - m[2].length - 1 } : null)
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mention && mentionMatches.length && (e.key === 'Enter' || e.key === 'Tab')) {
      e.preventDefault()
      insertMention(mentionMatches[0])
      return
    }
    if (e.key === 'Escape') { setReplyTo(null); setEditing(null); setMention(null); if (editing) setDraft('') }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  const act = async (fn: () => Promise<ChatMessage | void>, ok?: string) => {
    try {
      const m = await fn()
      if (m) merge([m])
      if (ok) toast(ok)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const startEdit = (m: ChatMessage) => { setEditing(m); setReplyTo(null); setDraft(m.body); requestAnimationFrame(() => inputRef.current?.focus()) }

  const groupAction = async (fn: () => Promise<void>, ok: string) => {
    try { await fn(); toast(ok); onLeft() } catch (e) { toast(errorMessage(e), 'error') }
  }

  const subtitle = {
    DIRECT: 'Private conversation',
    GENERAL: `Everyone · ${channel.memberCount} people`,
    ANNOUNCEMENT: 'Company announcements · admins post, everyone reads',
    TEAM: `Team · ${channel.memberCount} members`,
    GROUP: `Group · ${channel.memberCount} members${channel.createdByName ? ` · by ${channel.createdByName}` : ''}`,
  }[channel.type]

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <button onClick={onBack} className="btn-ghost -ml-2 p-1.5 md:hidden" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
        <ChannelIcon channel={channel} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-slate-900">{channel.name}</p>
          <p className="truncate text-xs text-slate-400">{channel.description ?? subtitle}</p>
        </div>
        {channel.members.length > 0 && channel.type !== 'DIRECT' && (
          <div className="hidden -space-x-2 sm:flex">
            {channel.members.slice(0, 4).map((m) => <span key={m.id} className="rounded-full ring-2 ring-white"><Avatar name={m.fullName} size="sm" /></span>)}
            {channel.members.length > 4 && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500 ring-2 ring-white">+{channel.members.length - 4}</span>}
          </div>
        )}
        <button onClick={() => setDialog('pins')} className="btn-ghost relative px-2" title="Pinned messages" aria-label="Pinned messages">
          <Pin className="h-4 w-4" />
          {channel.pinnedCount > 0 && <span className="text-xs font-semibold tabular-nums">{channel.pinnedCount}</span>}
        </button>
        {channel.type === 'GROUP' && (
          <div className="relative">
            <button onClick={() => setMenu((o) => !o)} className="btn-ghost px-2" aria-label="Group options" aria-expanded={menu}><MoreHorizontal className="h-4 w-4" /></button>
            {menu && (
              <div className="animate-pop-in absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl" onMouseLeave={() => setMenu(false)}>
                {channel.canManage && <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { setMenu(false); setDialog('edit-group') }}><Pencil className="h-4 w-4 text-slate-400" />Edit group</button>}
                <button className="flex w-full items-center gap-2 px-3 py-2 text-sm hover:bg-slate-50" onClick={() => { setMenu(false); groupAction(() => leaveGroup(channel.id), `You left ${channel.name}`) }}><LogOut className="h-4 w-4 text-slate-400" />Leave group</button>
                {channel.canManage && <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50" onClick={() => { setMenu(false); setDialog('delete-group') }}><Trash2 className="h-4 w-4" />Delete group</button>}
              </div>
            )}
          </div>
        )}
      </header>

      <div ref={listRef} onScroll={onScroll} className="scrollbar-thin flex-1 overflow-y-auto bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,.05)_1px,transparent_0)] [background-size:22px_22px] px-3 py-4 sm:px-5">
        {loading ? (
          <div className="space-y-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className={`flex ${i % 2 ? 'justify-end' : ''}`}><Skeleton className={`h-10 rounded-2xl ${i % 2 ? 'w-1/3' : 'w-1/2'}`} /></div>)}</div>
        ) : error ? (
          <ErrorBanner message={error} />
        ) : (
          <>
            {hasMore && <div className="mb-4 text-center"><button className="btn-secondary px-3 py-1 text-xs" onClick={loadOlder}>Load earlier messages</button></div>}
            {messages.length === 0 && (
              <div className="animate-page py-16 text-center">
                <span className="mx-auto mb-3 flex w-fit"><ChannelIcon channel={channel} size="md" /></span>
                <p className="font-semibold text-slate-700">This is the start of {channel.type === 'DIRECT' ? `your conversation with ${channel.name}` : channel.name}</p>
                <p className="text-sm text-slate-400">{channel.canPost ? 'Say hello 👋' : 'Announcements from your admins will appear here.'}</p>
              </div>
            )}
            <ol>
              {messages.map((m, i) => (
                <MessageItem
                  key={m.id}
                  m={m}
                  prev={messages[i - 1]}
                  mine={!!myId && m.authorId === myId}
                  fresh={freshIds.has(m.id)}
                  usernames={usernames}
                  canPin={channel.canPost}
                  canDelete={(!!myId && m.authorId === myId) || role === 'ORG_ADMIN'}
                  canClosePoll={(!!myId && m.authorId === myId) || role === 'ORG_ADMIN'}
                  onReply={() => { setReplyTo(m); setEditing(null); inputRef.current?.focus() }}
                  onEdit={() => startEdit(m)}
                  onReact={(emoji) => act(() => toggleReaction(m.id, emoji))}
                  onPin={() => act(() => pinMessage(m.id, !m.pinned), m.pinned ? 'Unpinned' : 'Pinned').then(() => qc.invalidateQueries({ queryKey: CHANNELS_KEY }))}
                  onDelete={() => act(async () => { await deleteMessage(m.id); merge([{ ...m, deleted: true, body: '', reactions: [], poll: null, pinned: false }]) })}
                  onChange={(nm) => merge([nm])}
                />
              ))}
            </ol>
          </>
        )}
      </div>

      {channel.canPost ? (
        <div className="relative border-t border-white/[.06] p-3">
          {mention && mentionMatches.length > 0 && (
            <ul className="animate-pop-in absolute bottom-full left-3 z-20 mb-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
              {mentionMatches.map((e, i) => (
                <li key={e.id}>
                  <button onMouseDown={(ev) => { ev.preventDefault(); insertMention(e) }} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-50 ${i === 0 ? 'bg-slate-50' : ''}`}>
                    <Avatar name={e.fullName} size="xs" /><span className="flex-1 truncate">{e.fullName}</span><span className="text-xs text-slate-400">@{e.username}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {(replyTo || editing) && (
            <div className="animate-pop-in mb-2 flex items-center gap-2 rounded-xl border-l-4 border-blue-500 bg-blue-50/60 px-3 py-2 text-xs">
              {editing ? <Pencil className="h-3.5 w-3.5 text-blue-600" /> : <CornerUpLeft className="h-3.5 w-3.5 text-blue-600" />}
              <span className="min-w-0 flex-1 truncate">
                <b className="text-blue-700">{editing ? 'Editing message' : `Replying to ${replyTo!.authorName ?? 'Former employee'}`}</b>
                {replyTo && <span className="text-slate-500"> · {replyTo.poll ? replyTo.poll.question : replyTo.body}</span>}
              </span>
              <button onClick={() => { setReplyTo(null); if (editing) { setEditing(null); setDraft('') } }} className="rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="Cancel"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <div className="flex items-end gap-2">
            {hasFeature('POLLS') && !editing && (
              <button onClick={() => setDialog('poll')} className="btn-ghost h-[42px] px-2.5" title="Create a poll" aria-label="Create a poll"><BarChart3 className="h-5 w-5" /></button>
            )}
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => onDraftChange(e.target.value, e.target.selectionStart)}
              onKeyDown={onKey}
              rows={Math.min(6, Math.max(1, draft.split('\n').length))}
              maxLength={4000}
              placeholder={channel.type === 'DIRECT' ? `Message ${channel.name}` : `Message #${channel.name} — type @ to mention`}
              aria-label="Message"
              className="input max-h-44 resize-none"
            />
            <button onClick={send} disabled={!draft.trim() || sending} className="btn-primary h-[42px] px-3" aria-label={editing ? 'Save edit' : 'Send'}>
              <Send className={`h-4 w-4 transition-transform ${draft.trim() ? 'translate-x-0.5 -rotate-12' : ''}`} />
            </button>
          </div>
          <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">Enter to send · Shift+Enter new line · @ to mention · TRK numbers become links · only your company sees this</p>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-amber-50/60 p-4 text-sm text-amber-800">
          <Megaphone className="h-4 w-4" /> Only company admins can post announcements.
        </div>
      )}

      {dialog === 'poll' && <PollModal channelId={channel.id} onClose={() => setDialog(null)} onCreated={(m) => { stickToBottom.current = true; merge([m], true); qc.invalidateQueries({ queryKey: CHANNELS_KEY }) }} />}
      {dialog === 'pins' && <PinnedModal channel={channel} onClose={() => setDialog(null)} />}
      {dialog === 'edit-group' && <GroupModal channel={channel} people={team} myId={myId} onClose={() => setDialog(null)} onSaved={() => { toast('Group saved'); qc.invalidateQueries({ queryKey: CHANNELS_KEY }) }} />}
      <ConfirmModal open={dialog === 'delete-group'} onClose={() => setDialog(null)} title="Delete group?"
        message={<>The group <b>{channel.name}</b> and all its messages will be deleted for everyone.</>}
        onConfirm={() => { setDialog(null); groupAction(() => deleteGroup(channel.id), `${channel.name} deleted`) }} />
    </>
  )
}

function MessageItem({
  m, prev, mine, fresh, usernames, canPin, canDelete, canClosePoll, onReply, onEdit, onReact, onPin, onDelete, onChange,
}: {
  m: ChatMessage
  prev?: ChatMessage
  mine: boolean
  fresh: boolean
  usernames: Map<string, string>
  canPin: boolean
  canDelete: boolean
  canClosePoll: boolean
  onReply: () => void
  onEdit: () => void
  onReact: (emoji: string) => void
  onPin: () => void
  onDelete: () => void
  onChange: (m: ChatMessage) => void
}) {
  const [picker, setPicker] = useState(false)
  const created = new Date(m.createdAt)
  const newDay = !prev || new Date(prev.createdAt).toDateString() !== created.toDateString()
  const grouped = !newDay && !!prev && prev.authorId === m.authorId && !prev.poll && !m.poll && created.getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000
  const time = created.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

  return (
    <li className={fresh ? 'animate-pop-in' : ''}>
      {newDay && (
        <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-slate-400">
          <span className="h-px flex-1 bg-slate-200" />
          <span className="rounded-full bg-white px-3 py-1 shadow-sm ring-1 ring-slate-200">{created.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
          <span className="h-px flex-1 bg-slate-200" />
        </div>
      )}
      <div className={`group relative flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${grouped ? 'mt-0.5' : 'mt-3'}`}>
        {!mine && (grouped ? <span className="w-7 shrink-0" /> : <Avatar name={m.authorName ?? '?'} size="sm" muted={!m.authorName} />)}
        <div className={`flex max-w-[80%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
          {!grouped && (
            <span className="mb-0.5 px-1 text-xs text-slate-400">
              {!mine && <b className="font-semibold text-slate-600">{m.authorName ?? 'Former employee'} </b>}{time}
            </span>
          )}
          {m.replyTo && !m.deleted && (
            <div className={`mb-0.5 max-w-full truncate rounded-xl border-l-2 px-2.5 py-1 text-xs ${mine ? 'border-blue-300 bg-blue-50 text-blue-900/70' : 'border-slate-300 bg-slate-100 text-slate-500'}`}>
              <b>{m.replyTo.authorName ?? 'Former employee'}</b> · {m.replyTo.deleted ? <i>deleted message</i> : m.replyTo.body}
            </div>
          )}
          {m.deleted ? (
            <div className="rounded-2xl border border-dashed border-slate-300 px-3 py-2 text-sm text-slate-400 italic">This message was deleted</div>
          ) : m.poll ? (
            <PollCard message={m} canClose={canClosePoll} onChange={onChange} />
          ) : (
            <div className={`relative rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed break-words whitespace-pre-wrap shadow-sm ${
              mine ? `bg-gradient-to-br from-blue-500 to-blue-600 text-white ${grouped ? 'rounded-tr-md' : 'rounded-br-md'}` : `bg-white/[.07] text-slate-800 ring-1 ring-white/[.06] ${grouped ? 'rounded-tl-md' : 'rounded-bl-md'}`
            }`}>
              <MessageBody text={m.body} usernames={usernames} mine={mine} />
              {(m.editedAt || m.pinned) && (
                <span className={`ml-2 inline-flex items-center gap-1 align-baseline text-[10px] ${mine ? 'text-blue-100' : 'text-slate-400'}`}>
                  {m.pinned && <Pin className="h-2.5 w-2.5" />}{m.editedAt && 'edited'}
                </span>
              )}
            </div>
          )}
          {m.reactions.length > 0 && (
            <div className={`mt-1 flex flex-wrap gap-1 ${mine ? 'justify-end' : ''}`}>
              {m.reactions.map((r) => (
                <button key={r.emoji} onClick={() => onReact(r.emoji)} title={r.names.join(', ')}
                  className={`animate-bounce-in flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ring-1 transition hover:scale-105 ${r.mine ? 'bg-blue-50 ring-blue-300' : 'bg-white ring-slate-200'}`}>
                  <span>{r.emoji}</span><span className="font-semibold text-slate-600 tabular-nums">{r.count}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {!m.deleted && (
          <div className={`absolute -top-3 z-10 flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 opacity-0 shadow-md transition group-hover:opacity-100 focus-within:opacity-100 ${mine ? 'right-2' : 'left-10'} ${picker ? 'opacity-100' : ''}`}>
            {picker ? (
              QUICK_EMOJIS.map((e) => (
                <button key={e} onClick={() => { onReact(e); setPicker(false) }} className="rounded-lg px-1.5 py-1 text-base transition hover:scale-125 hover:bg-slate-100" aria-label={`React ${e}`}>{e}</button>
              ))
            ) : (
              <>
                <IconBtn label="Add reaction" onClick={() => setPicker(true)}><SmilePlus className="h-4 w-4" /></IconBtn>
                <IconBtn label="Reply" onClick={onReply}><CornerUpLeft className="h-4 w-4" /></IconBtn>
                {mine && !m.poll && <IconBtn label="Edit" onClick={onEdit}><Pencil className="h-4 w-4" /></IconBtn>}
                {canPin && <IconBtn label={m.pinned ? 'Unpin' : 'Pin'} onClick={onPin}>{m.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}</IconBtn>}
                {canDelete && <IconBtn label="Delete" danger onClick={onDelete}><Trash2 className="h-4 w-4" /></IconBtn>}
              </>
            )}
            {picker && <IconBtn label="Close" onClick={() => setPicker(false)}><X className="h-4 w-4" /></IconBtn>}
          </div>
        )}
      </div>
    </li>
  )
}

function IconBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} title={label} aria-label={label}
      className={`rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 ${danger ? 'hover:text-red-600' : 'hover:text-slate-900'}`}>
      {children}
    </button>
  )
}
