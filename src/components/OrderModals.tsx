import { useState, type FormEvent } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import { errorMessage, type Order, type OrderInput, type OrderStatus } from '../api/client'
import { STATUS, STATUS_ORDER } from '../lib/status'
import { trackingUrl } from '../lib/format'
import Modal from './Modal'
import { CopyButton, ErrorBanner } from './ui'

const emptyForm = { customerName: '', customerPhone: '', customerEmail: '', origin: '', destination: '', description: '', estimatedDelivery: '' }
type FormState = typeof emptyForm

const fromOrder = (o: Order): FormState => ({
  customerName: o.customerName,
  customerPhone: o.customerPhone ?? '',
  customerEmail: o.customerEmail ?? '',
  origin: o.origin,
  destination: o.destination,
  description: o.description ?? '',
  estimatedDelivery: o.estimatedDelivery ?? '',
})

const toInput = (f: FormState): OrderInput => ({
  customerName: f.customerName.trim(),
  customerPhone: f.customerPhone.trim() || undefined,
  customerEmail: f.customerEmail.trim() || undefined,
  origin: f.origin.trim(),
  destination: f.destination.trim(),
  description: f.description.trim() || undefined,
  estimatedDelivery: f.estimatedDelivery || undefined,
})

/** Create (order = undefined) or edit an order. Mount it fresh each time it opens. */
export function OrderFormModal({
  order, onClose, onSubmit,
}: {
  order?: Order
  onClose: () => void
  onSubmit: (input: OrderInput) => Promise<Order>
}) {
  const [form, setForm] = useState<FormState>(order ? fromOrder(order) : emptyForm)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<Order | null>(null)
  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const saved = await onSubmit(toInput(form))
      if (order) onClose()
      else setCreated(saved)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    return (
      <Modal open onClose={onClose} title="Order created" size="sm">
        <div className="p-6 text-center">
          <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
            <Check className="h-7 w-7 text-emerald-600" />
          </div>
          <p className="mb-4 text-sm text-slate-500">Share this tracking number with {created.customerName}:</p>
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-4">
            <p className="font-mono text-2xl font-bold tracking-wider text-blue-700">{created.trackingNumber}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <CopyButton text={created.trackingNumber} label="Copy number" className="btn-primary" />
            <CopyButton text={trackingUrl(created.trackingNumber)} label="Copy link" className="btn-secondary" />
            <a href={`/track/${created.trackingNumber}`} target="_blank" rel="noreferrer" className="btn-secondary">
              <ExternalLink className="h-4 w-4" /> Open
            </a>
          </div>
          <button onClick={onClose} className="mt-5 text-sm text-slate-400 hover:text-slate-600">Done</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open onClose={onClose} title={order ? 'Edit order' : 'New order'} subtitle={order && <span className="font-mono">{order.trackingNumber}</span>} size="lg">
      <form onSubmit={submit} className="space-y-5 p-5">
        {error && <ErrorBanner message={error} />}
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">Customer</legend>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-name">Full name *</label>
            <input id="f-name" className="input" value={form.customerName} onChange={set('customerName')} placeholder="Jane Doe" required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="f-phone">Phone</label>
            <input id="f-phone" type="tel" className="input" value={form.customerPhone} onChange={set('customerPhone')} placeholder="+1 234 567 8900" maxLength={40} />
          </div>
          <div>
            <label className="label" htmlFor="f-email">Email</label>
            <input id="f-email" type="email" className="input" value={form.customerEmail} onChange={set('customerEmail')} placeholder="jane@example.com" />
          </div>
        </fieldset>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-3 text-xs font-semibold tracking-wide text-slate-400 uppercase">Shipment</legend>
          <div>
            <label className="label" htmlFor="f-origin">Origin *</label>
            <input id="f-origin" className="input" value={form.origin} onChange={set('origin')} placeholder="New York, NY" required maxLength={200} />
          </div>
          <div>
            <label className="label" htmlFor="f-dest">Destination *</label>
            <input id="f-dest" className="input" value={form.destination} onChange={set('destination')} placeholder="Los Angeles, CA" required maxLength={200} />
          </div>
          <div>
            <label className="label" htmlFor="f-eta">Estimated delivery</label>
            <input id="f-eta" type="date" className="input" value={form.estimatedDelivery} onChange={set('estimatedDelivery')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-desc">Description</label>
            <textarea id="f-desc" rows={2} className="input resize-none" value={form.description} onChange={set('description')} placeholder="Electronics – handle with care" maxLength={2000} />
          </div>
        </fieldset>
        <p className="text-xs text-slate-400">Phone and email are only visible to your team, never on the public tracking page.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : order ? 'Save changes' : 'Create & generate tracking'}</button>
        </div>
      </form>
    </Modal>
  )
}

/** Post a timeline update, optionally moving the order to a new status. */
export function UpdateModal({
  order, onClose, onSubmit,
}: {
  order: Order
  onClose: () => void
  onSubmit: (data: { message: string; location?: string; status?: OrderStatus }) => Promise<unknown>
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status)
  const [message, setMessage] = useState('')
  const [location, setLocation] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const pickStatus = (s: OrderStatus) => {
    setStatus(s)
    // Pre-fill a sensible message unless the user already typed their own.
    const defaults = STATUS_ORDER.map((x) => STATUS[x].defaultMessage)
    if (!message || defaults.includes(message)) setMessage(s === order.status ? '' : STATUS[s].defaultMessage)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit({ message: message.trim(), location: location.trim() || undefined, status: status !== order.status ? status : undefined })
      onClose()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal open onClose={onClose} title="Post update" subtitle={<><span className="font-mono">{order.trackingNumber}</span> · {order.customerName}</>}>
      <form onSubmit={submit} className="space-y-4 p-5">
        {error && <ErrorBanner message={error} />}
        <div>
          <span className="label">Status</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STATUS_ORDER.map((s) => {
              const meta = STATUS[s]
              const Icon = meta.icon
              const active = status === s
              return (
                <button
                  type="button"
                  key={s}
                  onClick={() => pickStatus(s)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                    active ? 'border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-500' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="leading-tight">{meta.label}</span>
                </button>
              )
            })}
          </div>
          {status !== order.status && (
            <p className="mt-2 text-xs text-blue-600">Status will change from {STATUS[order.status].label} to {STATUS[status].label}.</p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="u-msg">Message *</label>
          <textarea id="u-msg" rows={3} className="input resize-none" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Package arrived at sorting facility…" required maxLength={2000} />
        </div>
        <div>
          <label className="label" htmlFor="u-loc">Location</label>
          <input id="u-loc" className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Chicago, IL" maxLength={200} />
        </div>
        <p className="text-xs text-slate-400">This appears on the customer's public tracking page.</p>
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? 'Posting…' : 'Post update'}</button>
      </form>
    </Modal>
  )
}
