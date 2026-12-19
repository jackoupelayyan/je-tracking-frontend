export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** For date-only values ("2027-01-05"): parse as a local date so it doesn't shift a day across time zones. */
export const formatDate = (isoDate: string) => {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

export function timeAgo(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 45) return 'just now'
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60],
  ]
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, size] of units) {
    if (seconds >= size) return rtf.format(-Math.floor(seconds / size), unit)
  }
  return rtf.format(-Math.max(1, Math.floor(seconds / 60)), 'minute')
}

export const isOverdue = (estimatedDelivery: string | null, status: string) => {
  if (!estimatedDelivery || status === 'DELIVERED' || status === 'CANCELLED') return false
  const today = new Date().toISOString().slice(0, 10)
  return estimatedDelivery < today
}

export const trackingUrl = (tracking: string) => `${window.location.origin}/track/${tracking}`
