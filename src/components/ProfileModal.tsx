import { useEffect, useState, type FormEvent } from 'react'
import { errorMessage, getMe, updateProfile } from '../api/client'
import { useAuth } from '../context/AuthContext'
import Modal from './Modal'
import { ErrorBanner, Spinner } from './ui'
import { useToast } from './Toast'
import { ROLE_META } from '../lib/roles'

export default function ProfileModal({ onClose }: { onClose: () => void }) {
  const { refresh, role, username } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState<{ fullName: string; email: string; phone: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getMe()
      .then((me) => setForm({ fullName: me.fullName, email: me.email ?? '', phone: me.phone ?? '' }))
      .catch((e) => setError(errorMessage(e)))
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form) return
    setBusy(true)
    setError('')
    try {
      await updateProfile({ fullName: form.fullName, email: form.email || undefined, phone: form.phone || undefined })
      await refresh()
      toast('Profile saved')
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Your profile" subtitle={<>@{username} · {role && ROLE_META[role].label}</>} size="sm">
      {!form ? (
        <div className="flex justify-center p-8">{error ? <ErrorBanner message={error} /> : <Spinner />}</div>
      ) : (
        <form onSubmit={submit} className="space-y-4 p-5">
          {error && <ErrorBanner message={error} />}
          <div>
            <label className="label" htmlFor="p-name">Full name</label>
            <input id="p-name" className="input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="p-email">Email</label>
            <input id="p-email" type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="p-phone">Phone</label>
            <input id="p-phone" type="tel" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={40} />
          </div>
          <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
        </form>
      )}
    </Modal>
  )
}
