import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Building2, LayoutDashboard, MessagesSquare, Package, RefreshCw, Users } from 'lucide-react'
import { errorMessage, getChannels, getMyOrders, getOrgStats, getTeam, getTeams, openDirect } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import AppShell, { type NavItem, type Range } from '../components/AppShell'
import BentoStage, { type PanelSpec } from '../components/BentoStage'
import { canManageTeam } from '../lib/roles'
import { isOverdue } from '../lib/format'
import OrdersTab from './org/OrdersTab'
import TeamTab from './org/TeamTab'
import ActivityTab from './org/ActivityTab'
import CompanyTab from './org/CompanyTab'
import ChatTab, { CHANNELS_KEY } from './org/ChatTab'
import { overviewPanels } from './org/overviewPanels'
import { ActivitySummary, CompanySummary, orderStatPanels, teamStatPanels } from './org/pagePanels'

type Tab = 'overview' | 'orders' | 'team' | 'chat' | 'activity' | 'company'

export default function OrgDashboard() {
  const { orgName, role, username, hasFeature } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState<Range>(14)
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
  const statsQ = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats, refetchInterval: 60_000 })
  const ordersQ = useQuery({ queryKey: ['org', 'orders'], queryFn: () => getMyOrders(), refetchInterval: 60_000 })
  const people = peopleQ.data ?? []
  const teams = teamsOn ? teamsQ.data ?? [] : []
  const myId = people.find((e) => e.username === username)?.id
  const unread = (channelsQ.data ?? []).reduce((n, c) => n + c.unread, 0)

  // "N things need you today": real counts only.
  const late = (ordersQ.data ?? []).filter((o) => isOverdue(o.estimatedDelivery, o.status)).length
  const unassigned = isDriver ? 0 : statsQ.data?.unassignedActive ?? 0
  const needs = late + unassigned + unread
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  const needsText = needs === 0 ? 'all caught up' : `${needs} ${needs === 1 ? 'thing needs' : 'things need'} you today`
  const hour = new Date().getHours()
  const greet = `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}, ${(people.find((e) => e.id === myId)?.fullName ?? username ?? '').split(' ')[0]}`

  const nav: NavItem<Tab>[] = [
    ...(analyticsOn ? [{ id: 'overview' as const, label: 'Overview', icon: LayoutDashboard, section: 'Workspace' }] : []),
    { id: 'orders', label: isDriver ? 'My deliveries' : 'Orders', icon: Package, badge: unassigned || undefined, section: 'Workspace' },
    ...(chatOn ? [{ id: 'chat' as const, label: 'Messages', icon: MessagesSquare, badge: unread || undefined, section: 'Workspace' }] : []),
    { id: 'activity', label: 'Activity', icon: Activity, section: 'Workspace' },
    { id: 'team', label: 'Team', icon: Users, section: 'Company' },
    { id: 'company', label: 'Company', icon: Building2, section: 'Company' },
  ]
  const titles: Record<Tab, string> = {
    overview: greet, orders: isDriver ? 'My deliveries' : 'Orders', team: 'Team', chat: 'Messages', activity: 'Activity', company: 'Company',
  }
  const subtitles: Record<Tab, string> = {
    overview: `${today} · ${needsText}`,
    orders: late ? `${late} running late · ${today}` : today,
    team: `${people.filter((e) => e.active).length} active people${teamsOn ? ` · ${teams.length} teams` : ''}`,
    chat: unread ? `${unread} unread` : 'Only your company can see these conversations',
    activity: 'Every update your team posts, newest first',
    company: orgName ?? '',
  }

  const go = useCallback((t: Tab, extra?: Record<string, string>) => setParams(t === home && !extra ? {} : { tab: t, ...extra }), [setParams, home])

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

  const panels: PanelSpec[] = (() => {
    switch (tab) {
      case 'overview':
        return overviewPanels(range, { chatOn, goOrders: (p) => go('orders', { tab: 'orders', ...p }) })
      case 'orders':
        return [
          ...orderStatPanels(range, analyticsOn),
          { id: 'orders-list', span: { lg: 12, md: 2 }, hover: false, content: <OrdersTab team={people} teams={teams} myId={myId} /> },
        ]
      case 'chat':
        return [{ id: 'chat', span: { lg: 12, md: 2 }, hover: false, className: 'h-[calc(100vh-130px)] min-h-[520px]', content: <ChatTab team={people} myId={myId} /> }]
      case 'activity':
        return [
          { id: 'feed', span: { lg: 8, md: 2 }, hover: false, content: <div className="p-4 sm:p-5"><ActivityTab /></div> },
          { id: 'summary', span: { lg: 4, md: 2 }, content: <ActivitySummary /> },
        ]
      case 'team':
        return [
          ...teamStatPanels(people),
          {
            id: 'people', span: { lg: 12, md: 2 }, hover: false, content: (
              <TeamTab
                team={people} teams={teams} teamsEnabled={teamsOn} chatEnabled={chatOn}
                teamsLoading={teamsQ.isLoading} teamsError={teamsQ.error} loading={peopleQ.isLoading} error={peopleQ.error}
                canManage={canManageTeam(role)} myId={myId}
                onViewOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', assignee: id })}
                onViewTeamOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', team: id })}
                onMessage={chatOn ? messagePerson : undefined}
                onOpenChat={openTeamChat}
              />
            ),
          },
        ]
      case 'company':
        return [
          { id: 'company-form', span: { lg: 8, md: 2 }, hover: false, content: <div className="p-4 sm:p-5"><CompanyTab canManage={canManageTeam(role)} /></div> },
          { id: 'company-summary', span: { lg: 4, md: 2 }, content: <CompanySummary /> },
        ]
    }
  })()

  return (
    <AppShell
      nav={nav}
      active={tab}
      onNavigate={(t) => go(t)}
      workspace={orgName || 'Company portal'}
      title={titles[tab]}
      subtitle={subtitles[tab]}
      range={tab === 'overview' || tab === 'orders' ? range : undefined}
      onRange={setRange}
      onSearch={(q) => go('orders', { tab: 'orders', q })}
      actions={
        <button onClick={() => qc.invalidateQueries({ queryKey: ['org'] })} className="glass hidden h-10 w-10 items-center justify-center text-slate-500 hover:text-slate-900 sm:flex" title="Refresh" aria-label="Refresh">
          <RefreshCw className="h-[18px] w-[18px]" />
        </button>
      }
    >
      <BentoStage pageKey={tab} panels={panels} />
    </AppShell>
  )
}
