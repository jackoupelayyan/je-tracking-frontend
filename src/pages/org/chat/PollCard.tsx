import { useState } from 'react'
import { BarChart3, Check, Lock } from 'lucide-react'
import { closePoll, errorMessage, votePoll, type ChatMessage } from '../../../api/client'
import { useToast } from '../../../components/Toast'

export default function PollCard({ message, canClose, onChange }: { message: ChatMessage; canClose: boolean; onChange: (m: ChatMessage) => void }) {
  const poll = message.poll!
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const totalVotes = poll.options.reduce((n, o) => n + o.votes, 0)
  const voted = poll.options.some((o) => o.mine)

  const choose = async (optionId: string) => {
    if (poll.closed || busy) return
    const mine = poll.options.filter((o) => o.mine).map((o) => o.id)
    const next = poll.multipleChoice
      ? (mine.includes(optionId) ? mine.filter((id) => id !== optionId) : [...mine, optionId])
      : (mine.includes(optionId) ? [] : [optionId])
    setBusy(true)
    try { onChange(await votePoll(poll.id, next)) } catch (e) { toast(errorMessage(e), 'error') } finally { setBusy(false) }
  }

  const close = async () => {
    try { onChange(await closePoll(poll.id)) } catch (e) { toast(errorMessage(e), 'error') }
  }

  return (
    <div className="w-[min(78vw,340px)] rounded-2xl bg-white p-4 text-slate-800 shadow-sm ring-1 ring-slate-200">
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-violet-600 uppercase">
        <BarChart3 className="h-3.5 w-3.5" /> Poll {poll.multipleChoice && '· pick any'}
        {poll.closed && <span className="ml-auto flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-slate-500 normal-case"><Lock className="h-3 w-3" />Closed</span>}
      </p>
      <p className="mb-3 font-semibold">{poll.question}</p>
      <ul className="space-y-2">
        {poll.options.map((o) => {
          const pct = totalVotes ? Math.round((o.votes / totalVotes) * 100) : 0
          return (
            <li key={o.id}>
              <button
                onClick={() => choose(o.id)}
                disabled={poll.closed || busy}
                title={o.voters.length ? o.voters.join(', ') : 'No votes yet'}
                className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition ${
                  o.mine ? 'border-violet-400 ring-1 ring-violet-400' : 'border-slate-200 hover:border-slate-300'
                } ${poll.closed ? 'cursor-default' : 'active:scale-[.99]'}`}
              >
                <span className={`absolute inset-y-0 left-0 transition-[width] duration-700 ease-out ${o.mine ? 'bg-violet-100' : 'bg-slate-100'}`}
                  style={{ width: `${voted || poll.closed ? pct : 0}%` }} />
                <span className="relative flex items-center gap-2">
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center border ${poll.multipleChoice ? 'rounded' : 'rounded-full'} ${o.mine ? 'border-violet-500 bg-violet-500 text-white' : 'border-slate-300'}`}>
                    {o.mine && <Check className="h-3 w-3" />}
                  </span>
                  <span className="flex-1">{o.text}</span>
                  {(voted || poll.closed) && <span className="text-xs font-semibold text-slate-500 tabular-nums">{pct}%</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
        <span>{poll.totalVoters} {poll.totalVoters === 1 ? 'person' : 'people'} voted{!voted && !poll.closed && ' · tap to vote'}</span>
        {canClose && !poll.closed && <button onClick={close} className="font-medium text-slate-500 hover:text-slate-800">Close poll</button>}
      </div>
    </div>
  )
}
