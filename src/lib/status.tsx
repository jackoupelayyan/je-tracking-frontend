import { CheckCircle2, Clock, PackageCheck, Truck, XCircle, type LucideIcon } from 'lucide-react'
import type { OrderStatus } from '../api/client'

interface StatusMeta {
  label: string
  /** Badge / pill colours. */
  badge: string
  /** Solid dot / accent colour. */
  dot: string
  /** Large banner colours. */
  banner: string
  icon: LucideIcon
  /** Suggested timeline message when switching to this status. */
  defaultMessage: string
}

export const STATUS: Record<OrderStatus, StatusMeta> = {
  PENDING: {
    label: 'Order Received',
    badge: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    dot: 'bg-amber-500',
    banner: 'from-amber-500 to-orange-500',
    icon: Clock,
    defaultMessage: 'Order received and being prepared',
  },
  IN_TRANSIT: {
    label: 'In Transit',
    badge: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    dot: 'bg-blue-500',
    banner: 'from-blue-600 to-sky-500',
    icon: Truck,
    defaultMessage: 'Package is on its way',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    badge: 'bg-violet-50 text-violet-700 ring-violet-600/20',
    dot: 'bg-violet-500',
    banner: 'from-violet-600 to-fuchsia-500',
    icon: PackageCheck,
    defaultMessage: 'Out for delivery today',
  },
  DELIVERED: {
    label: 'Delivered',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    dot: 'bg-emerald-500',
    banner: 'from-emerald-600 to-teal-500',
    icon: CheckCircle2,
    defaultMessage: 'Package delivered',
  },
  CANCELLED: {
    label: 'Cancelled',
    badge: 'bg-red-50 text-red-700 ring-red-600/20',
    dot: 'bg-red-500',
    banner: 'from-red-600 to-rose-500',
    icon: XCircle,
    defaultMessage: 'Order cancelled',
  },
}

export const STATUS_ORDER: OrderStatus[] = ['PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED']

/** The happy-path stages shown in the progress stepper. */
export const PROGRESS_STEPS: OrderStatus[] = ['PENDING', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED']

export function StatusBadge({ status, className = '' }: { status: OrderStatus; className?: string }) {
  const s = STATUS[status]
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.badge} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}
