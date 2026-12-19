import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Activity, Building2, Package, RefreshCw, Users } from 'lucide-react'
import { getTeam } from '../api/client'
import { useAuth } from '../context/AuthContext'
import AppHeader from '../components/AppHeader'
import { canManageTeam } from '../lib/roles'
import OrdersTab from './org/OrdersTab'
import TeamTab from './org/TeamTab'
import ActivityTab from './org/ActivityTab'
import CompanyTab from './org/CompanyTab'

type Tab = 'orders' | 'team' | 'activity' | 'company'

export default function OrgDashboard() {
  const { orgName, role, username } = useAuth()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'orders'
  const isDriver = role === 'DRIVER'

  const teamQ = useQuery({ queryKey: ['org', 'team'], queryFn: getTeam })
  const team = teamQ.data ?? []
  const myId = team.find((e) => e.username === username)?.id

  const tabs: { id: Tab; label: string; icon: typeof Package }[] = [
    { id: 'orders', label: isDriver ? 'My deliveries' : 'Orders', icon: Package },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'activity', label: 'Activity', icon: Activity },
    { id: 'company', label: 'Company', icon: Building2 },
  ]

  const go = (t: Tab, extra?: Record<string, string>) => setParams(t === 'orders' && !extra ? {} : { tab: t, ...extra })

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
              {id === 'team' && team.length > 0 && <span className="rounded-full bg-slate-100 px-1.5 text-xs text-slate-500">{team.filter((e) => e.active).length}</span>}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {tab === 'orders' && <OrdersTab team={team} myId={myId} />}
        {tab === 'team' && (
          <TeamTab
            team={team}
            loading={teamQ.isLoading}
            error={teamQ.error}
            canManage={canManageTeam(role)}
            myId={myId}
            onViewOrders={isDriver ? undefined : (id) => go('orders', { tab: 'orders', assignee: id })}
          />
        )}
        {tab === 'activity' && <ActivityTab />}
        {tab === 'company' && <CompanyTab canManage={canManageTeam(role)} />}
      </main>
    </div>
  )
}
