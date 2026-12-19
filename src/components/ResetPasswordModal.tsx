import { useState, type FormEvent } from 'react'
import { errorMessage } from '../api/client'
import Modal from './Modal'
import { CopyButton, ErrorBanner } from './ui'

export function generatePassword(length = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  return Array.from(crypto.getRandomValues(new Uint32Array(length)), (b) => chars[b % chars.length]).join('')
}

export default function ResetPasswordModal({
  name, username, onClose, onSubmit,
}: {
  name: string
  username: string
  onClose: () => void
  onSubmit: (password: string) => Promise<void>
}) {
  const [pw, setPw] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await onSubmit(pw)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Reset password" subtitle={`${name} · @${username}`} size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="r-pw">New password</label>
          <div className="flex gap-2">
            <input id="r-pw" className="input font-mono" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} autoComplete="off" />
            {pw ? <CopyButton text={pw} className="btn-secondary shrink-0" title="Copy password" /> : null}
            <button type="button" className="btn-secondary shrink-0" onClick={() => setPw(generatePassword())}>Generate</button>
          </div>
          <p className="mt-1 text-xs text-slate-400">Copy it before saving, then share it with them securely. Their current sessions keep working until they sign out.</p>
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
      </form>
    </Modal>
  )
}
