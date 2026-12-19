import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Hash, MessageSquarePlus, MessagesSquare, Send, Trash2, Users } from 'lucide-react'
import {
  deleteMessage, errorMessage, getChannels, getMessages, markChannelRead, openDirect, postMessage,
  type Channel, type ChatMessage, type Employee,
} from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'
import Modal from '../../components/Modal'
import Avatar from '../../components/Avatar'
import { EmptyState, ErrorBanner, Spinner } from '../../components/ui'
import { ROLE_META } from '../../lib/roles'

const POLL_MS = 3000
export const CHANNELS_KEY = ['org', 'chat', 'channels']

export default function ChatTab({ team, myId }: { team: Employee[]; myId?: string }) {
  const [params, setParams] = useSearchParams()
  const qc = useQueryClient()
  const toast = useToast()
  const [picker, setPicker] = useState(false)
  const channelsQ = useQuery({ queryKey: CHANNELS_KEY, queryFn: getChannels, refetchInterval: 10_000 })
  const channels = useMemo(() => channelsQ.data ?? [], [channelsQ.data])

  const selectedId = params.get('channel') ?? ''
  const select = (id: string) => setParams((p) => { p.set('tab', 'chat'); if (id) p.set('channel', id); else p.delete('channel'); return p }, { replace: !id })
  const selected = channels.find((c) => c.id === selectedId)

  // On a wide screen, open General by default.
  useEffect(() => {
    if (!selectedId && channels.length && window.matchMedia('(min-width: 768px)').matches) select(channels[0].id)
  }, [channels.length, selectedId])

  const startDirect = async (userId: string) => {
    try {
      const ch = await openDirect(userId)
      setPicker(false)
      await qc.invalidateQueries({ queryKey: CHANNELS_KEY })
      select(ch.id)
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  if (channelsQ.isLoading) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
  if (channelsQ.error) return <ErrorBanner message={errorMessage(channelsQ.error)} />

  const groups: [string, Channel[]][] = [
    ['Channels', channels.filter((c) => c.type !== 'DIRECT')],
    ['Direct messages', channels.filter((c) => c.type === 'DIRECT')],
  ]

  return (
    <div className="card flex h-[calc(100vh-190px)] min-h-[480px] overflow-hidden">
      {/* Sidebar */}
      <aside className={`w-full shrink-0 flex-col border-r border-slate-200 md:flex md:w-72 ${selected ? 'hidden' : 'flex'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="font-semibold text-slate-900">Chat</h2>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setPicker(true)} title="New direct message">
            <MessageSquarePlus className="h-4 w-4" /> New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto py-2">
          {groups.map(([label, list]) => (
            <div key={label} className="mb-2">
              <p className="px-4 py-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</p>
              {list.length === 0 && label === 'Direct messages' && (
                <button onClick={() => setPicker(true)} className="px-4 py-1 text-xs text-blue-600 hover:underline">Start a conversation</button>
              )}
              {list.map((c) => (
                <button
                  key={c.id}
                  onClick={() => select(c.id)}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left transition ${c.id === selectedId ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <ChannelIcon channel={c} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm ${c.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>{c.name}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {c.lastMessage ? `${c.lastMessage.authorId === myId ? 'You' : c.lastMessage.authorName?.split(' ')[0] ?? 'Former employee'}: ${c.lastMessage.body}` : 'No messages yet'}
                    </span>
                  </span>
                  {c.unread > 0 && <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">{c.unread > 99 ? '99+' : c.unread}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </aside>

      {/* Conversation */}
      <section className={`min-w-0 flex-1 flex-col ${selected ? 'flex' : 'hidden md:flex'}`}>
        {selected ? (
          <Conversation key={selected.id} channel={selected} myId={myId} onBack={() => select('')} />
        ) : (
          <div className="m-auto"><EmptyState icon={MessagesSquare} title="Pick a conversation">Talk with your whole company, your teams, or one colleague.</EmptyState></div>
        )}
      </section>

      {picker && (
        <Modal open onClose={() => setPicker(false)} title="New direct message" size="sm">
          <PeoplePicker team={team.filter((e) => e.id !== myId && e.active)} onPick={startDirect} />
        </Modal>
      )}
    </div>
  )
}

function ChannelIcon({ channel }: { channel: Channel }) {
  if (channel.type === 'DIRECT') return <Avatar name={channel.name} size="sm" muted={!channel.directUser} />
  return (
    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${channel.type === 'GENERAL' ? 'bg-blue-100 text-blue-600' : 'bg-violet-100 text-violet-600'}`}>
      {channel.type === 'GENERAL' ? <Hash className="h-4 w-4" /> : <Users className="h-4 w-4" />}
    </span>
  )
}

function PeoplePicker({ team, onPick }: { team: Employee[]; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const list = team.filter((e) => !q || e.fullName.toLowerCase().includes(q.toLowerCase()) || e.username.includes(q.toLowerCase()))
  return (
    <div className="p-3">
      <input autoFocus className="input mb-2" placeholder="Search people…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />
      <ul className="max-h-80 overflow-y-auto">
        {list.map((e) => (
          <li key={e.id}>
            <button onClick={() => onPick(e.id)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-slate-50">
              <Avatar name={e.fullName} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{e.fullName}</span>
                <span className="block truncate text-xs text-slate-400">{ROLE_META[e.role].label}{e.teams.length > 0 && ` · ${e.teams.map((t) => t.name).join(', ')}`}</span>
              </span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-2 py-4 text-center text-sm text-slate-400">No one found</li>}
      </ul>
    </div>
  )
}

/** One open conversation: loads the latest page, polls for new messages, marks them read. */
function Conversation({ channel, myId, onBack }: { channel: Channel; myId?: string; onBack: () => void }) {
  const { role } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const lastAt = useRef<string | undefined>(undefined)

  const merge = useCallback((incoming: ChatMessage[], where: 'end' | 'start') => {
    if (!incoming.length) return
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id))
      const fresh = incoming.filter((m) => !seen.has(m.id))
      const next = where === 'end' ? [...prev, ...fresh] : [...fresh, ...prev]
      lastAt.current = next[next.length - 1]?.createdAt
      return next
    })
  }, [])

  const markRead = useCallback(() => {
    markChannelRead(channel.id).then(() => qc.invalidateQueries({ queryKey: CHANNELS_KEY })).catch(() => {})
  }, [channel.id, qc])

  // First page.
  useEffect(() => {
    getMessages(channel.id)
      .then((page) => { merge(page.messages, 'end'); setHasMore(page.hasMore); markRead() })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false))
  }, [channel.id, merge, markRead])

  // Poll for new messages while open.
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return
      try {
        const page = await getMessages(channel.id, lastAt.current ? { after: lastAt.current } : {})
        if (page.messages.length) {
          merge(page.messages, 'end')
          markRead()
        }
      } catch { /* next tick retries */ }
    }, POLL_MS)
    return () => clearInterval(t)
  }, [channel.id, merge, markRead])

  // Keep the view pinned to the newest message unless the user scrolled up to read history.
  useLayoutEffect(() => {
    const el = listRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const onScroll = () => {
    const el = listRef.current
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  const loadOlder = async () => {
    const el = listRef.current
    const before = messages[0]?.createdAt
    if (!before || !el) return
    const prevHeight = el.scrollHeight
    stickToBottom.current = false
    const page = await getMessages(channel.id, { before })
    merge(page.messages, 'start')
    setHasMore(page.hasMore)
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - prevHeight })
  }

  const send = async () => {
    const body = draft.trim()
    if (!body || sending) return
    setSending(true)
    try {
      const msg = await postMessage(channel.id, body)
      setDraft('')
      stickToBottom.current = true
      merge([msg], 'end')
      qc.invalidateQueries({ queryKey: CHANNELS_KEY })
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setSending(false)
    }
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      send()
    }
  }

  const remove = async (m: ChatMessage) => {
    try {
      await deleteMessage(m.id)
      setMessages((prev) => prev.filter((x) => x.id !== m.id))
      qc.invalidateQueries({ queryKey: CHANNELS_KEY })
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const subtitle = channel.type === 'DIRECT' ? 'Private conversation' : channel.type === 'GENERAL' ? `Everyone · ${channel.memberCount} people` : `Team · ${channel.memberCount} members`

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <button onClick={onBack} className="btn-ghost -ml-2 p-1.5 md:hidden" aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
        <ChannelIcon channel={channel} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-slate-900">{channel.name}</p>
          <p className="truncate text-xs text-slate-400">{subtitle}</p>
        </div>
      </header>

      <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto bg-slate-50/60 px-4 py-4">
        {loading ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : error ? (
          <ErrorBanner message={error} />
        ) : (
          <>
            {hasMore && (
              <div className="mb-4 text-center"><button className="btn-secondary px-3 py-1 text-xs" onClick={loadOlder}>Load earlier messages</button></div>
            )}
            {messages.length === 0 && (
              <p className="py-10 text-center text-sm text-slate-400">No messages yet. Say hello 👋</p>
            )}
            <MessageList messages={messages} myId={myId} canDeleteAny={role === 'ORG_ADMIN'} onDelete={remove} />
          </>
        )}
      </div>

      <div className="border-t border-slate-100 p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKey}
            rows={Math.min(5, Math.max(1, draft.split('\n').length))}
            maxLength={4000}
            placeholder={`Message ${channel.type === 'DIRECT' ? channel.name : '#' + channel.name}`}
            aria-label="Message"
            className="input max-h-40 resize-none"
          />
          <button onClick={send} disabled={!draft.trim() || sending} className="btn-primary h-[42px] px-3" aria-label="Send">
            <Send className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">Enter to send · Shift+Enter for a new line · only your company can see this</p>
      </div>
    </>
  )
}

function MessageList({ messages, myId, canDeleteAny, onDelete }: { messages: ChatMessage[]; myId?: string; canDeleteAny: boolean; onDelete: (m: ChatMessage) => void }) {
  return (
    <ol className="space-y-1">
      {messages.map((m, i) => {
        const prev = messages[i - 1]
        const mine = !!myId && m.authorId === myId
        const day = new Date(m.createdAt).toDateString()
        const newDay = !prev || new Date(prev.createdAt).toDateString() !== day
        // Group consecutive messages from the same person within 5 minutes.
        const grouped = !newDay && prev?.authorId === m.authorId && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000
        const time = new Date(m.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        return (
          <li key={m.id}>
            {newDay && (
              <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                {new Date(m.createdAt).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                <span className="h-px flex-1 bg-slate-200" />
              </div>
            )}
            <div className={`group flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${grouped ? '' : 'mt-3'}`}>
              {!mine && (grouped ? <span className="w-7 shrink-0" /> : <Avatar name={m.authorName ?? '?'} size="sm" muted={!m.authorName} />)}
              <div className={`flex max-w-[78%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {!grouped && (
                  <span className="mb-0.5 px-1 text-xs text-slate-400">
                    {!mine && <b className="font-semibold text-slate-600">{m.authorName ?? 'Former employee'} </b>}{time}
                  </span>
                )}
                <div className={`rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words ${mine ? 'rounded-br-md bg-blue-600 text-white' : 'rounded-bl-md bg-white text-slate-800 ring-1 ring-slate-200'}`}>
                  {m.body}
                </div>
              </div>
              {(mine || canDeleteAny) && (
                <button onClick={() => onDelete(m)} className="mb-1 rounded p-1 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:text-red-500 focus:opacity-100" title="Delete message" aria-label="Delete message">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
