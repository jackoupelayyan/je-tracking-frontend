import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Building2, MessagesSquare, Package, RefreshCw, Users } from 'lucide-react'
import { errorMessage, getChannels, getTeam, getTeams, openDirect } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import AppHeader from '../components/AppHeader'
import { canManageTeam } from '../lib/roles'
import OrdersTab from './org/OrdersTab'
import TeamTab from './org/TeamTab'
import ActivityTab from './org/ActivityTab'
import CompanyTab from './org/CompanyTab'
import ChatTab, { CHANNELS_KEY } from './org/ChatTab'

type Tab = 'orders' | 'team' | 'chat' | 'activity' | 'company'

export default function OrgDashboard() {
  const { orgName, role, username } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'orders'
  const isDriver = role === 'DRIVER'

  const peopleQ = useQuery({ queryKey: ['org', 'team'], queryFn: getTeam })
  const teamsQ = useQuery({ queryKey: ['org', 'teams'], queryFn: getTeams })
  // Polled everywhere so the Chat tab shows an unread badge.
  const channelsQ = useQuery({ queryKey: CHANNELS_KEY, queryFn: getChannels, refetchInterval: 15_000 })
  const people = peopleQ.data ?? []
  const teams = teamsQ.data ?? []
  const myId = people.find((e) => e.username === username)?.id
  const unread = (channelsQ.data ?? []).reduce((n, c) => n + c.unread, 0)

  const tabs: { id: Tab; label: string; icon: typeof Package }[] = [
    { id: 'orders', label: isDriver ? 'My deliveries' : 'Orders', icon: Package },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'chat', label: 'Chat', icon: MessagesSquare },
    { id: 'activity', label: 'Activity', icon: Activity },
    { id: 'company', label: 'Company', icon: Building2 },
  ]

  const go = (t: Tab, extra?: Record<string, string>) => setParams(t === 'orders' && !extra ? {} : { tab: t, ...extra })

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
    <div className="min-h-screen">
      <AppHeader
        subtitle={orgName || 'Company portal'}
        actions={
          <button onClick={() => qc.invalidateQueries({ queryKey: ['org'] })} className="btn-ghost p-2" title="Refresh" aria-label="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
        }
      />
      <nav className="sticky top-[61px] z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => go(id)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${
                tab === id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
              {id === 'team' && people.length > 0 && <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">{people.filter((e) => e.active).length}</span>}
              {id === 'chat' && unread > 0 && (
                <span className="rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white tabular-nums" aria-label={`${unread} unread`}>{unread > 99 ? '99+' : unread}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      <main className={`mx-auto max-w-6xl px-4 ${tab === 'chat' ? 'py-4' : 'py-6 sm:py-8'}`}>
        {tab === 'orders' && <OrdersTab team={people} teams={teams} myId={myId} />}
        {tab === 'team' && (
          <TeamTab
            team={people}
            teams={teams}
            teamsLoading={teamsQ.isLoading}
            teamsError={teamsQ.error}
            loading={peopleQ.isLoading}
            error={peopleQ.error}
            canManage={canManageTeam(role)}
            myId={myId}
            onViewOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', assignee: id })}
            onViewTeamOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', team: id })}
            onMessage={messagePerson}
            onOpenChat={openTeamChat}
          />
        )}
        {tab === 'chat' && <ChatTab team={people} myId={myId} />}
        {tab === 'activity' && <ActivityTab />}
        {tab === 'company' && <CompanyTab canManage={canManageTeam(role)} />}
      </main>
    </div>
  )
}
