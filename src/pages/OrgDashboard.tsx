import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Building2, LayoutDashboard, MessagesSquare, Package, RefreshCw, Users } from 'lucide-react'
import { errorMessage, getChannels, getTeam, getTeams, openDirect } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import AppShell, { type NavItem } from '../components/AppShell'
import { canManageTeam } from '../lib/roles'
import OverviewTab from './org/OverviewTab'
import OrdersTab from './org/OrdersTab'
import TeamTab from './org/TeamTab'
import ActivityTab from './org/ActivityTab'
import CompanyTab from './org/CompanyTab'
import ChatTab, { CHANNELS_KEY } from './org/ChatTab'

type Tab = 'overview' | 'orders' | 'team' | 'chat' | 'activity' | 'company'

export default function OrgDashboard() {
  const { orgName, role, username, hasFeature } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const isDriver = role === 'DRIVER'
  const chatOn = hasFeature('CHAT')
  const teamsOn = hasFeature('TEAMS')
  const analyticsOn = hasFeature('ANALYTICS')

  const home: Tab = analyticsOn ? 'overview' : 'orders'
  const requested = (params.get('tab') as Tab) || home
  const allowed: Tab[] = [...(analyticsOn ? ['overview' as const] : []), 'orders', 'team', ...(chatOn ? ['chat' as const] : []), 'activity', 'company']
  const tab = allowed.includes(requested) ? requested : home

  const peopleQ = useQuery({ queryKey: ['org', 'team'], queryFn: getTeam })
  const teamsQ = useQuery({ queryKey: ['org', 'teams'], queryFn: getTeams, enabled: teamsOn })
  const channelsQ = useQuery({ queryKey: CHANNELS_KEY, queryFn: getChannels, refetchInterval: 15_000, enabled: chatOn })
  const people = peopleQ.data ?? []
  const teams = teamsOn ? teamsQ.data ?? [] : []
  const myId = people.find((e) => e.username === username)?.id
  const unread = (channelsQ.data ?? []).reduce((n, c) => n + c.unread, 0)

  const nav: NavItem<Tab>[] = [
    ...(analyticsOn ? [{ id: 'overview' as const, label: 'Overview', icon: LayoutDashboard, section: 'Workspace' }] : []),
    { id: 'orders', label: isDriver ? 'My deliveries' : 'Orders', icon: Package, section: 'Workspace' },
    ...(chatOn ? [{ id: 'chat' as const, label: 'Chat', icon: MessagesSquare, badge: unread, section: 'Workspace' }] : []),
    { id: 'activity', label: 'Activity', icon: Activity, section: 'Workspace' },
    { id: 'team', label: 'Team', icon: Users, section: 'Company' },
    { id: 'company', label: 'Company', icon: Building2, section: 'Company' },
  ]
  const titles: Record<Tab, string> = {
    overview: 'Overview', orders: isDriver ? 'My deliveries' : 'Orders', team: 'Team', chat: 'Chat', activity: 'Activity', company: 'Company',
  }

  const go = (t: Tab, extra?: Record<string, string>) => setParams(t === home && !extra ? {} : { tab: t, ...extra })

  const messagePerson = async (userId: string) => {
    try {
      const ch = await openDirect(userId)
      await qc.invalidateQueries({ queryKey: CHANNELS_KEY })
      go('chat', { channel: ch.id })
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  const openTeamChat = async (teamId: string) => {
    const channels = await qc.fetchQuery({ queryKey: CHANNELS_KEY, queryFn: getChannels })
    const ch = channels.find((c) => c.teamId === teamId)
    if (ch) go('chat', { channel: ch.id })
    else toast("You're not in this team's chat", 'error')
  }

  return (
    <AppShell
      nav={nav}
      active={tab}
      onNavigate={(t) => go(t)}
      workspace={orgName || 'Company portal'}
      title={titles[tab]}
      actions={
        <button onClick={() => qc.invalidateQueries({ queryKey: ['org'] })} className="btn-ghost p-2" title="Refresh" aria-label="Refresh">
          <RefreshCw className="h-[18px] w-[18px]" />
        </button>
      }
    >
      {tab === 'overview' && <OverviewTab onOpen={(t, p) => go(t, { tab: t, ...p })} />}
      {tab === 'orders' && <OrdersTab team={people} teams={teams} myId={myId} />}
      {tab === 'team' && (
        <TeamTab
          team={people}
          teams={teams}
          teamsEnabled={teamsOn}
          teamsLoading={teamsQ.isLoading}
          teamsError={teamsQ.error}
          loading={peopleQ.isLoading}
          error={peopleQ.error}
          canManage={canManageTeam(role)}
          myId={myId}
          onViewOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', assignee: id })}
          onViewTeamOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', team: id })}
          onMessage={chatOn ? messagePerson : undefined}
          onOpenChat={openTeamChat}
          chatEnabled={chatOn}
        />
      )}
      {tab === 'chat' && <ChatTab team={people} myId={myId} />}
      {tab === 'activity' && <ActivityTab />}
      {tab === 'company' && <CompanyTab canManage={canManageTeam(role)} />}
    </AppShell>
  )
}
