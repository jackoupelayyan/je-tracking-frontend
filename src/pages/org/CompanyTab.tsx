import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Mail, MapPin, Phone } from 'lucide-react'
import { errorMessage, getCompany, updateCompany, type Organization } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'
import { ErrorBanner, Spinner } from '../../components/ui'

export default function CompanyTab({ canManage }: { canManage: boolean }) {
  const q = useQuery({ queryKey: ['org', 'company'], queryFn: getCompany })
  if (q.isLoading) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" /></div>
  if (q.error || !q.data) return <ErrorBanner message={errorMessage(q.error)} />
  return canManage ? <CompanyForm company={q.data} /> : <CompanyCard company={q.data} />
}

function CompanyCard({ company }: { company: Organization }) {
  return (
    <div className="card max-w-xl space-y-3 p-6 text-sm">
      <p className="flex items-center gap-2 text-lg font-bold text-slate-900"><Building2 className="h-5 w-5 text-slate-400" />{company.name}</p>
      {company.contactEmail && <p className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-400" />{company.contactEmail}</p>}
      {company.phone && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-slate-400" />{company.phone}</p>}
      {company.address && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" />{company.address}</p>}
      <p className="text-xs text-slate-400">{company.employeeCount} employees · {company.orderCount} orders · only company admins can edit these details</p>
    </div>
  )
}

function CompanyForm({ company }: { company: Organization }) {
  const qc = useQueryClient()
  const toast = useToast()
  const { refresh } = useAuth()
  const [form, setForm] = useState({
    name: company.name, contactEmail: company.contactEmail ?? '', phone: company.phone ?? '', address: company.address ?? '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await updateCompany({
        name: form.name, contactEmail: form.contactEmail.trim() || undefined, phone: form.phone.trim() || undefined, address: form.address.trim() || undefined,
      })
      await Promise.all([qc.invalidateQueries({ queryKey: ['org'] }), refresh()])
      toast('Company details saved')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card max-w-xl space-y-4 p-6">
      <div>
        <h2 className="font-semibold text-slate-900">Company details</h2>
        <p className="text-xs text-slate-500">The company name is shown to customers as the carrier on the tracking page.</p>
      </div>
      {error && <ErrorBanner message={error} />}
      <div>
        <label className="label" htmlFor="c-name">Company name *</label>
        <input id="c-name" className="input" value={form.name} onChange={set('name')} required maxLength={120} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="c-email">Contact email</label>
          <input id="c-email" type="email" className="input" value={form.contactEmail} onChange={set('contactEmail')} />
        </div>
        <div>
          <label className="label" htmlFor="c-phone">Phone</label>
          <input id="c-phone" type="tel" className="input" value={form.phone} onChange={set('phone')} maxLength={40} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="c-address">Address</label>
        <input id="c-address" className="input" value={form.address} onChange={set('address')} maxLength={300} />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">{company.employeeCount} employees · {company.orderCount} orders</p>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}
