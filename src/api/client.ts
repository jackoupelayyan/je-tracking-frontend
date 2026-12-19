import axios, { AxiosError } from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// A 401 on an authenticated call means the session is gone (expired, or the org was deleted).
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      window.dispatchEvent(new Event('auth:expired'))
    }
    return Promise.reject(error)
  },
)

/** Turns any API error into a sentence a person can read. */
export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Cannot reach the server. Check your connection and try again.'
    const data = err.response.data as { message?: string } | undefined
    if (data?.message) return data.message
    // The dev proxy answers 5xx with no body when the backend isn't running.
    if (err.response.status >= 500) return 'The server is not responding. Make sure the backend is running, then try again.'
  }
  return fallback
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type OrderStatus = 'PENDING' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED'
export type Role = 'ORG' | 'SUPER_ADMIN'

export interface OrderUpdate {
  id: string
  message: string
  location: string | null
  status: OrderStatus | null
  createdAt: string
}

export interface PublicOrder {
  trackingNumber: string
  organizationName: string
  customerName: string
  origin: string
  destination: string
  description: string | null
  estimatedDelivery: string | null
  status: OrderStatus
  createdAt: string
  updatedAt: string
  updates: OrderUpdate[]
}

export interface Order extends PublicOrder {
  id: string
  customerPhone: string | null
  customerEmail: string | null
}

export interface OrderInput {
  customerName: string
  customerPhone?: string
  customerEmail?: string
  origin: string
  destination: string
  description?: string
  estimatedDelivery?: string
}

export interface Organization {
  id: string
  name: string
  username: string
  contactEmail: string | null
  createdAt: string
  orderCount: number
  activeOrderCount: number
}

export interface OrgStats {
  total: number
  byStatus: Record<OrderStatus, number>
  createdLast7Days: number
  deliveredLast7Days: number
}

export interface AdminStats {
  totalOrganizations: number
  totalOrders: number
  byStatus: Record<OrderStatus, number>
  createdLast7Days: number
}

export interface LoginResult {
  token: string
  role: Role
  orgName: string | null
  username: string
  expiresAt: string
}

export interface OrderFilter {
  status?: OrderStatus
  q?: string
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const login = async (username: string, password: string) =>
  (await api.post<LoginResult>('/auth/login', { username, password })).data

export const changePassword = async (currentPassword: string, newPassword: string) => {
  await api.post('/auth/change-password', { currentPassword, newPassword })
}

// ── Public ────────────────────────────────────────────────────────────────────

export const trackOrder = async (trackingNumber: string) =>
  (await api.get<PublicOrder>(`/track/${encodeURIComponent(trackingNumber)}`)).data

// ── Org ───────────────────────────────────────────────────────────────────────

export const getOrgStats = async () => (await api.get<OrgStats>('/org/stats')).data

export const getMyOrders = async (filter: OrderFilter = {}) =>
  (await api.get<Order[]>('/org/orders', { params: filter })).data

export const createOrder = async (data: OrderInput) => (await api.post<Order>('/org/orders', data)).data

export const updateOrder = async (id: string, data: OrderInput) =>
  (await api.put<Order>(`/org/orders/${id}`, data)).data

export const deleteOrder = async (id: string) => {
  await api.delete(`/org/orders/${id}`)
}

/** Posts a timeline entry and, if `status` is given, changes the order status in the same step. */
export const addOrderUpdate = async (
  orderId: string,
  data: { message: string; location?: string; status?: OrderStatus },
) => (await api.post<Order>(`/org/orders/${orderId}/updates`, data)).data

export const updateOrderStatus = async (orderId: string, status: OrderStatus) =>
  (await api.patch<Order>(`/org/orders/${orderId}/status`, { status })).data

// ── Admin ─────────────────────────────────────────────────────────────────────

export const getAdminStats = async () => (await api.get<AdminStats>('/admin/stats')).data

export const getOrgs = async () => (await api.get<Organization[]>('/admin/orgs')).data

export const createOrg = async (data: { name: string; username: string; password: string; contactEmail?: string }) =>
  (await api.post<Organization>('/admin/orgs', data)).data

export const updateOrg = async (id: string, data: { name: string; contactEmail?: string }) =>
  (await api.put<Organization>(`/admin/orgs/${id}`, data)).data

export const resetOrgPassword = async (id: string, newPassword: string) => {
  await api.patch(`/admin/orgs/${id}/password`, { newPassword })
}

export const deleteOrg = async (id: string) => {
  await api.delete(`/admin/orgs/${id}`)
}

export const getAllOrders = async (filter: OrderFilter = {}) =>
  (await api.get<Order[]>('/admin/orders', { params: filter })).data

export default api
