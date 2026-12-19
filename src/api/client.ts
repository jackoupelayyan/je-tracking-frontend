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
export type OrgRole = 'ORG_ADMIN' | 'DISPATCHER' | 'DRIVER'
export type Feature = 'CHAT' | 'ANNOUNCEMENTS' | 'POLLS' | 'TEAMS' | 'INTERNAL_NOTES' | 'ANALYTICS' | 'EXPORT'
export const ALL_FEATURES: Feature[] = ['CHAT', 'ANNOUNCEMENTS', 'POLLS', 'TEAMS', 'INTERNAL_NOTES', 'ANALYTICS', 'EXPORT']
export type Role = 'SUPER_ADMIN' | OrgRole

export interface OrderUpdate {
  id: string
  message: string
  location: string | null
  status: OrderStatus | null
  /** Company-only fields; absent on the public tracking page. */
  internalNote?: boolean
  authorName?: string | null
  createdAt: string
}

export interface UserSummary {
  id: string
  fullName: string
  username: string
}

export interface TeamSummary {
  id: string
  name: string
}

export interface Team {
  id: string
  name: string
  description: string | null
  members: UserSummary[]
  activeOrders: number
  createdAt: string
}

export type ChannelType = 'GENERAL' | 'ANNOUNCEMENT' | 'TEAM' | 'GROUP' | 'DIRECT'

export interface ReactionSummary { emoji: string; count: number; mine: boolean; names: string[] }

export interface PollOption { id: string; text: string; votes: number; voters: string[]; mine: boolean }

export interface Poll {
  id: string
  question: string
  multipleChoice: boolean
  closed: boolean
  totalVoters: number
  options: PollOption[]
}

export interface ChatMessage {
  id: string
  channelId: string
  authorId: string | null
  /** Null when the author's account was removed. */
  authorName: string | null
  body: string
  /** Server times as sent; pass them back unchanged for `since` / `before`. */
  createdAt: string
  updatedAt: string
  editedAt: string | null
  deleted: boolean
  pinned: boolean
  replyTo: { id: string; authorName: string | null; body: string; deleted: boolean } | null
  reactions: ReactionSummary[]
  poll: Poll | null
}

export interface Channel {
  id: string
  type: ChannelType
  name: string
  description: string | null
  teamId: string | null
  directUser: UserSummary | null
  members: UserSummary[]
  memberCount: number
  unread: number
  pinnedCount: number
  canPost: boolean
  canManage: boolean
  createdByName: string | null
  lastMessage: ChatMessage | null
}

export type NotificationType = 'ORDER_ASSIGNED' | 'MENTION' | 'ANNOUNCEMENT' | 'ADDED_TO_GROUP'

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  body: string | null
  link: string | null
  createdAt: string
  read: boolean
}

export interface Analytics {
  days: { date: string; created: number; delivered: number }[]
  byStatus: Record<OrderStatus, number>
  avgDeliveryHours: number | null
  onTimeRate: number | null
  topDrivers: { id: string; name: string; delivered: number; active: number }[]
  teams: { id: string; name: string; delivered: number; active: number }[]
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
  assignedTo: UserSummary | null
  team: TeamSummary | null
  createdByName: string | null
}

export interface OrderInput {
  customerName: string
  customerPhone?: string
  customerEmail?: string
  origin: string
  destination: string
  description?: string
  estimatedDelivery?: string
  assignedToId?: string
  teamId?: string
}

export interface Organization {
  id: string
  name: string
  contactEmail: string | null
  phone: string | null
  address: string | null
  createdAt: string
  orderCount: number
  activeOrderCount: number
  employeeCount: number
  active: boolean
  maxEmployees: number | null
  features: Feature[]
}

export interface CompanyInput {
  name: string
  contactEmail?: string
  phone?: string
  address?: string
}

export interface Employee {
  id: string
  username: string
  fullName: string
  email: string | null
  phone: string | null
  role: OrgRole
  active: boolean
  createdAt: string
  lastLoginAt: string | null
  activeAssigned: number
  delivered: number
  updatesPosted: number
  teams: TeamSummary[]
}

export interface Activity {
  id: string
  message: string
  location: string | null
  status: OrderStatus | null
  internalNote: boolean
  authorName: string | null
  createdAt: string
  orderId: string
  trackingNumber: string
  customerName: string
}

export interface Me {
  id: string
  username: string
  fullName: string
  email: string | null
  phone: string | null
  role: Role
  orgId: string | null
  orgName: string | null
  features: Feature[]
}

export interface OrgStats {
  total: number
  byStatus: Record<OrderStatus, number>
  createdLast7Days: number
  deliveredLast7Days: number
  unassignedActive: number
}

export interface AdminStats {
  totalOrganizations: number
  totalUsers: number
  totalOrders: number
  byStatus: Record<OrderStatus, number>
  createdLast7Days: number
}

export interface LoginResult {
  token: string
  role: Role
  orgName: string | null
  username: string
  fullName: string
  expiresAt: string
}

export interface OrderFilter {
  status?: OrderStatus
  q?: string
  /** 'me', 'unassigned' or an employee id. */
  assignee?: string
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export const login = async (username: string, password: string) =>
  (await api.post<LoginResult>('/auth/login', { username, password })).data

export const changePassword = async (currentPassword: string, newPassword: string) => {
  await api.post('/auth/change-password', { currentPassword, newPassword })
}

export const getMe = async () => (await api.get<Me>('/auth/me')).data

export const updateProfile = async (data: { fullName: string; email?: string; phone?: string }) =>
  (await api.put<Me>('/auth/me', data)).data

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

/**
 * Posts a timeline entry and, if `status` is given, changes the order status in the same step.
 * `internalNote` entries are visible to the company only.
 */
export const addOrderUpdate = async (
  orderId: string,
  data: { message: string; location?: string; status?: OrderStatus; internalNote?: boolean },
) => (await api.post<Order>(`/org/orders/${orderId}/updates`, data)).data

/** Pass null to unassign. */
export const assignOrder = async (orderId: string, userId: string | null) =>
  (await api.patch<Order>(`/org/orders/${orderId}/assign`, { userId })).data

export const getActivity = async (limit = 50) => (await api.get<Activity[]>('/org/activity', { params: { limit } })).data

// ── Team & company ────────────────────────────────────────────────────────────

export const getTeam = async () => (await api.get<Employee[]>('/org/team')).data

export const createEmployee = async (data: {
  fullName: string; username: string; password: string; email?: string; phone?: string; role: OrgRole
}) => (await api.post<Employee>('/org/team', data)).data

export const updateEmployee = async (
  id: string,
  data: { fullName: string; email?: string; phone?: string; role: OrgRole; active: boolean },
) => (await api.put<Employee>(`/org/team/${id}`, data)).data

export const resetEmployeePassword = async (id: string, newPassword: string) => {
  await api.patch(`/org/team/${id}/password`, { newPassword })
}

export const deleteEmployee = async (id: string) => {
  await api.delete(`/org/team/${id}`)
}

export const getTeams = async () => (await api.get<Team[]>('/org/teams')).data

export const createTeam = async (data: { name: string; description?: string; memberIds: string[] }) =>
  (await api.post<Team>('/org/teams', data)).data

export const updateTeam = async (id: string, data: { name: string; description?: string; memberIds: string[] }) =>
  (await api.put<Team>(`/org/teams/${id}`, data)).data

export const deleteTeam = async (id: string) => {
  await api.delete(`/org/teams/${id}`)
}

// ── Chat ──────────────────────────────────────────────────────────────────────

export const getChannels = async () => (await api.get<Channel[]>('/org/chat/channels')).data

export const openDirect = async (userId: string) => (await api.post<Channel>('/org/chat/direct', { userId })).data

export const createGroup = async (data: { name: string; description?: string; memberIds: string[] }) =>
  (await api.post<Channel>('/org/chat/groups', data)).data

export const updateGroup = async (id: string, data: { name: string; description?: string; memberIds: string[] }) =>
  (await api.put<Channel>(`/org/chat/groups/${id}`, data)).data

export const leaveGroup = async (id: string) => { await api.post(`/org/chat/groups/${id}/leave`) }

export const deleteGroup = async (id: string) => { await api.delete(`/org/chat/groups/${id}`) }

/** Newest page by default; `before` for older history; `since` (an updatedAt) for new and changed messages. */
export const getMessages = async (channelId: string, opts: { since?: string; before?: string; limit?: number } = {}) =>
  (await api.get<{ messages: ChatMessage[]; hasMore: boolean }>(`/org/chat/channels/${channelId}/messages`, { params: opts })).data

export const getPinned = async (channelId: string) => (await api.get<ChatMessage[]>(`/org/chat/channels/${channelId}/pins`)).data

export const postMessage = async (channelId: string, body: string, replyToId?: string) =>
  (await api.post<ChatMessage>(`/org/chat/channels/${channelId}/messages`, { body, replyToId })).data

export const editMessage = async (id: string, body: string) => (await api.put<ChatMessage>(`/org/chat/messages/${id}`, { body })).data

export const deleteMessage = async (id: string) => { await api.delete(`/org/chat/messages/${id}`) }

export const toggleReaction = async (id: string, emoji: string) =>
  (await api.post<ChatMessage>(`/org/chat/messages/${id}/reactions`, { emoji })).data

export const pinMessage = async (id: string, pinned: boolean) => (await api.put<ChatMessage>(`/org/chat/messages/${id}/pin`, { pinned })).data

export const createPoll = async (channelId: string, data: { question: string; options: string[]; multipleChoice: boolean }) =>
  (await api.post<ChatMessage>(`/org/chat/channels/${channelId}/polls`, data)).data

export const votePoll = async (pollId: string, optionIds: string[]) =>
  (await api.post<ChatMessage>(`/org/chat/polls/${pollId}/vote`, { optionIds })).data

export const closePoll = async (pollId: string) => (await api.post<ChatMessage>(`/org/chat/polls/${pollId}/close`)).data

export const markChannelRead = async (channelId: string) => { await api.post(`/org/chat/channels/${channelId}/read`) }

// ── Notifications & analytics ─────────────────────────────────────────────────

export const getNotifications = async () =>
  (await api.get<{ unread: number; items: AppNotification[] }>('/notifications', { params: { limit: 30 } })).data

export const markNotificationRead = async (id: string) => { await api.post(`/notifications/${id}/read`) }

export const markAllNotificationsRead = async () => { await api.post('/notifications/read-all') }

export const getAnalytics = async (days = 14) => (await api.get<Analytics>('/org/analytics', { params: { days } })).data

export const getCompany = async () => (await api.get<Organization>('/org/company')).data

export const updateCompany = async (data: CompanyInput) => (await api.put<Organization>('/org/company', data)).data

export const updateOrderStatus = async (orderId: string, status: OrderStatus) =>
  (await api.patch<Order>(`/org/orders/${orderId}/status`, { status })).data

// ── Admin ─────────────────────────────────────────────────────────────────────

export const getAdminStats = async () => (await api.get<AdminStats>('/admin/stats')).data

export const getOrgs = async () => (await api.get<Organization[]>('/admin/orgs')).data

export const createOrg = async (data: {
  name: string; contactEmail?: string; phone?: string; adminFullName: string; adminUsername: string; adminPassword: string
}) => (await api.post<Organization>('/admin/orgs', data)).data

export const updateOrg = async (id: string, data: CompanyInput) =>
  (await api.put<Organization>(`/admin/orgs/${id}`, data)).data

export const getOrgUsers = async (orgId: string) => (await api.get<Employee[]>(`/admin/orgs/${orgId}/users`)).data

export const addOrgUser = async (orgId: string, data: {
  fullName: string; username: string; password: string; email?: string; phone?: string; role: OrgRole
}) => (await api.post<Employee>(`/admin/orgs/${orgId}/users`, data)).data

export const updateOrgSettings = async (id: string, data: { active: boolean; maxEmployees: number | null; features: Feature[] }) =>
  (await api.put<Organization>(`/admin/orgs/${id}/settings`, data)).data

export const resetUserPassword = async (userId: string, newPassword: string) => {
  await api.patch(`/admin/users/${userId}/password`, { newPassword })
}

export const setUserActive = async (userId: string, active: boolean) => {
  await api.patch(`/admin/users/${userId}/active`, { active })
}

export const deleteOrg = async (id: string) => {
  await api.delete(`/admin/orgs/${id}`)
}

export const getAllOrders = async (filter: OrderFilter = {}) =>
  (await api.get<Order[]>('/admin/orders', { params: filter })).data

export default api
