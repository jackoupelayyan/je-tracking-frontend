import type { Order } from '../api/client'
import { STATUS } from './status'

const cell = (v: unknown) => {
  const s = v == null ? '' : String(v)
  // Quote everything; neutralise leading =,+,-,@ so spreadsheets don't run it as a formula.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

export function downloadOrdersCsv(orders: Order[], filename: string) {
  const header = ['Tracking', 'Status', 'Customer', 'Phone', 'Email', 'Origin', 'Destination', 'Estimated delivery', 'Organization', 'Created', 'Last update']
  const rows = orders.map((o) => [
    o.trackingNumber, STATUS[o.status].label, o.customerName, o.customerPhone, o.customerEmail, o.origin, o.destination,
    o.estimatedDelivery, o.organizationName, o.createdAt, o.updatedAt,
  ])
  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
