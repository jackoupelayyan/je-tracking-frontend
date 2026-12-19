import type { OrgRole, Role } from '../api/client'

export const ROLE_META: Record<Role, { label: string; badge: string; description: string }> = {
  SUPER_ADMIN: { label: 'Super admin', badge: 'bg-slate-900 text-white', description: 'Manages all companies' },
  ORG_ADMIN: {
    label: 'Admin',
    badge: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20',
    description: 'Manages employees, company settings and all orders',
  },
  DISPATCHER: {
    label: 'Dispatcher',
    badge: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/20',
    description: 'Creates, edits and assigns orders, posts updates',
  },
  DRIVER: {
    label: 'Driver',
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
    description: 'Sees only orders assigned to them and posts updates on those',
  },
}

export const ORG_ROLES: OrgRole[] = ['ORG_ADMIN', 'DISPATCHER', 'DRIVER']

export const canManageOrders = (role: Role | null) => role === 'ORG_ADMIN' || role === 'DISPATCHER'
export const canManageTeam = (role: Role | null) => role === 'ORG_ADMIN'

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
