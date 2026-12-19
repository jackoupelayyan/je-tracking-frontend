import { useState, type FormEvent } from 'react'
import { changePassword, errorMessage } from '../api/client'
import Modal from './Modal'
import { ErrorBanner } from './ui'
import { useToast } from './Toast'

export default function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const close = () => {
    setCurrent(''); setNext(''); setConfirm(''); setError('')
    onClose()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next !== confirm) return setError('The new passwords do not match.')
    setBusy(true)
    setError('')
    try {
      await changePassword(current, next)
      toast('Password changed')
      close()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={close} title="Change password" size="sm">
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <label className="label" htmlFor="pw-current">Current password</label>
          <input id="pw-current" type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
        </div>
        <div>
          <label className="label" htmlFor="pw-new">New password</label>
          <input id="pw-new" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
          <p className="mt-1 text-xs text-slate-400">At least 8 characters.</p>
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">Confirm new password</label>
          <input id="pw-confirm" type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </Modal>
  )
}
