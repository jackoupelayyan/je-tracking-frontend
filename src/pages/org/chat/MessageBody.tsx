import type { ReactNode } from 'react'

/** Turns @username, TRK-XXXXXXXX tracking numbers and links into highlighted / clickable parts. */
export default function MessageBody({ text, usernames, mine }: { text: string; usernames: Map<string, string>; mine: boolean }) {
  const parts: ReactNode[] = []
  const re = /(@[A-Za-z0-9_.-]{3,40})|(TRK-[A-Z0-9]{6,8})|(https?:\/\/[^\s]+)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index))
    const [token] = m
    if (m[1]) {
      const name = usernames.get(token.slice(1).toLowerCase())
      parts.push(
        name ? (
          <span key={m.index} title={`@${token.slice(1)}`} className={`rounded px-1 font-semibold ${mine ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700'}`}>@{name}</span>
        ) : token,
      )
    } else if (m[2]) {
      parts.push(
        <a key={m.index} href={`/track/${token}`} target="_blank" rel="noreferrer"
          className={`font-mono font-semibold underline decoration-dotted underline-offset-2 ${mine ? 'text-white' : 'text-blue-600'}`}>{token}</a>,
      )
    } else {
      parts.push(<a key={m.index} href={token} target="_blank" rel="noreferrer noopener" className="break-all underline underline-offset-2">{token}</a>)
    }
    last = m.index + token.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}
