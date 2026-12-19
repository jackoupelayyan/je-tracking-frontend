import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, ExternalLink, Package, Pencil, Plus, Send, Trash2, Truck } from 'lucide-react'
import {
  addOrderUpdate, assignOrder, createOrder, deleteOrder, errorMessage, getMyOrders, updateOrder,
  type Employee, type Order, type OrderStatus, type Team,
} from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../components/Toast'
import { ConfirmModal } from '../../components/Modal'
import { AssigneeSelect, OrderFormModal, UpdateModal } from '../../components/OrderModals'
import { FilterBar, OrderCard, matchesSearch, sortOrders, statusCounts, type SortKey } from '../../components/OrderList'
import { CopyButton, EmptyState, ErrorBanner, SkeletonList } from '../../components/ui'
import { downloadOrdersCsv } from '../../lib/csv'
import { trackingUrl } from '../../lib/format'
import { canManageOrders } from '../../lib/roles'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'update' | 'delete'; order: Order } | null

export default function OrdersTab({ team, teams, myId }: { team: Employee[]; teams: Team[]; myId?: string }) {
  const { role, hasFeature } = useAuth()
  const manager = canManageOrders(role)
  const toast = useToast()
  const qc = useQueryClient()

  const [dialog, setDialog] = useState<Dialog>(null)
  const [params, setParams] = useSearchParams()
  // Status and search live in the URL so stat panels and the sidebar search can set them.
  const [search, setSearchState] = useState(params.get('q') ?? '')
  const status = (params.get('status') as OrderStatus | null) ?? 'ALL'
  const setStatus = (v: OrderStatus | 'ALL') => setParams((p) => { const n = new URLSearchParams(p); if (v === 'ALL') n.delete('status'); else n.set('status', v); return n }, { replace: true })
  const setSearch = (v: string) => setSearchState(v)
  const urlQ = params.get('q') ?? ''
  const [lastUrlQ, setLastUrlQ] = useState(urlQ)
  if (urlQ !== lastUrlQ) { setLastUrlQ(urlQ); setSearchState(urlQ) }
  const [sort, setSort] = useState<SortKey>('newest')
  // In the URL so the Team tab can link to "orders assigned to X".
  const assignee = params.get('assignee') ?? ''
  const setAssignee = (v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set('assignee', v); else n.delete('assignee'); return n }, { replace: true })
  const teamFilter = params.get('team') ?? ''
  const setTeamFilter = (v: string) => setParams((p) => { const n = new URLSearchParams(p); if (v) n.set('team', v); else n.delete('team'); return n }, { replace: true })

  const ordersQ = useQuery({ queryKey: ['org', 'orders'], queryFn: () => getMyOrders(), refetchInterval: 60_000 })
  const refresh = () => qc.invalidateQueries({ queryKey: ['org'] })

  const orders = useMemo(() => ordersQ.data ?? [], [ordersQ.data])
  const searched = useMemo(
    () => orders.filter((o) => matchesSearch(o, search.trim()) && matchesAssignee(o, assignee, myId) && (!teamFilter || o.team?.id === teamFilter)),
    [orders, search, assignee, myId, teamFilter],
  )
  const visible = useMemo(
    () => sortOrders(status === 'ALL' ? searched : searched.filter((o) => o.status === status), sort),
    [searched, status, sort],
  )
  const counts = useMemo(() => statusCounts(searched), [searched])


  const del = useMutation({
    mutationFn: (o: Order) => deleteOrder(o.id),
    onSuccess: (_, o) => { toast(`Order ${o.trackingNumber} deleted`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  const assign = useMutation({
    mutationFn: ({ order, userId }: { order: Order; userId: string }) => assignOrder(order.id, userId || null),
    onSuccess: (o) => { toast(o.assignedTo ? `Assigned to ${o.assignedTo.fullName}` : 'Unassigned'); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  return (
    <div className="p-4 sm:p-5">
      <FilterBar
        search={search} onSearch={setSearch}
        status={status} onStatus={setStatus}
        sort={sort} onSort={setSort}
        counts={counts}
        right={
          <>
            {teams.length > 0 && (
              <select className="input w-auto max-w-40" value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team">
                <option value="">All teams</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            )}
            {manager && (
              <select className="input w-auto max-w-44" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Filter by assignee">
                <option value="">Everyone</option>
                <option value="me">Assigned to me</option>
                <option value="unassigned">Unassigned</option>
                {team.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
              </select>
            )}
            {hasFeature('EXPORT') && <button className="btn-secondary" disabled={!visible.length} onClick={() => downloadOrdersCsv(visible, `orders-${new Date().toISOString().slice(0, 10)}.csv`)} title="Export the orders shown to CSV">
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export</span>
            </button>}
            {manager && (
              <button onClick={() => setDialog({ kind: 'create' })} className="btn-primary">
                <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New order</span>
              </button>
            )}
          </>
        }
      />

      {ordersQ.isLoading ? (
        <SkeletonList count={5} />
      ) : ordersQ.error ? (
        <ErrorBanner message={errorMessage(ordersQ.error)} />
      ) : orders.length === 0 ? (
        manager ? (
          <EmptyState icon={Package} title="No orders yet">
            Create your first order to get a tracking number you can share with your customer.
            <div className="mt-4"><button className="btn-primary" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> New order</button></div>
          </EmptyState>
        ) : (
          <EmptyState icon={Truck} title="Nothing assigned to you">Orders your dispatcher assigns to you will show up here.</EmptyState>
        )
      ) : visible.length === 0 ? (
        <EmptyState icon={Package} title="No matching orders">
          Try a different search or filter.
          {(assignee || teamFilter) && <div className="mt-3"><button className="btn-secondary" onClick={() => { setAssignee(''); setTeamFilter('') }}>Clear filters</button></div>}
        </EmptyState>
      ) : (
        <div className="stagger space-y-3">
          {visible.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              assignControl={manager && (
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  Assign
                  <AssigneeSelect
                    team={team}
                    value={order.assignedTo?.id ?? ''}
                    onChange={(userId) => assign.mutate({ order, userId })}
                    className="input max-w-64 py-1.5 text-xs"
                  />
                </label>
              )}
              actions={
                <>
                  <CopyButton text={trackingUrl(order.trackingNumber)} title="Copy customer tracking link" className="btn-ghost hidden p-2 sm:inline-flex" />
                  <a href={`/track/${order.trackingNumber}`} target="_blank" rel="noreferrer" className="btn-ghost hidden p-2 sm:inline-flex" title="Open public tracking page">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  {manager && (
                    <>
                      <button onClick={() => setDialog({ kind: 'edit', order })} className="btn-ghost p-2" title="Edit order" aria-label="Edit order">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => setDialog({ kind: 'delete', order })} className="btn-ghost p-2 hover:text-red-600" title="Delete order" aria-label="Delete order">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button onClick={() => setDialog({ kind: 'update', order })} className="btn ml-1 bg-blue-50 px-3 py-1.5 text-blue-700 hover:bg-blue-100" title="Post an update">
                    <Send className="h-4 w-4" /> <span className="hidden md:inline">Update</span>
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}

      {dialog?.kind === 'create' && (
        <OrderFormModal
          team={team}
          teams={teams}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => { const o = await createOrder(input); refresh(); return o }}
        />
      )}
      {dialog?.kind === 'edit' && (
        <OrderFormModal
          order={dialog.order}
          team={team}
          teams={teams}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => { const o = await updateOrder(dialog.order.id, input); toast('Order saved'); refresh(); return o }}
        />
      )}
      {dialog?.kind === 'update' && (
        <UpdateModal
          order={dialog.order}
          allowInternal={hasFeature('INTERNAL_NOTES')}
          onClose={() => setDialog(null)}
          onSubmit={async (data) => { await addOrderUpdate(dialog.order.id, data); toast(data.internalNote ? 'Internal note added' : 'Update posted'); refresh() }}
        />
      )}
      <ConfirmModal
        open={dialog?.kind === 'delete'}
        onClose={() => setDialog(null)}
        busy={del.isPending}
        title="Delete order?"
        message={dialog?.kind === 'delete' && <>Order <b className="font-mono">{dialog.order.trackingNumber}</b> for {dialog.order.customerName} and its whole history will be removed. Its tracking link will stop working. This can't be undone.</>}
        onConfirm={() => dialog?.kind === 'delete' && del.mutate(dialog.order)}
      />
    </div>
  )
}

function matchesAssignee(o: Order, assignee: string, myId?: string) {
  if (!assignee) return true
  if (assignee === 'unassigned') return !o.assignedTo && !['DELIVERED', 'CANCELLED'].includes(o.status)
  if (assignee === 'me') return !!myId && o.assignedTo?.id === myId
  return o.assignedTo?.id === assignee
}
