import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, ExternalLink, Package, Pencil, Plus, RefreshCw, Send, Trash2, Truck, TrendingUp } from 'lucide-react'
import {
  addOrderUpdate, createOrder, deleteOrder, errorMessage, getMyOrders, getOrgStats, updateOrder,
  type Order, type OrderStatus,
} from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import AppHeader from '../components/AppHeader'
import { ConfirmModal } from '../components/Modal'
import { OrderFormModal, UpdateModal } from '../components/OrderModals'
import { FilterBar, OrderCard, matchesSearch, sortOrders, statusCounts, type SortKey } from '../components/OrderList'
import { CopyButton, EmptyState, ErrorBanner, Spinner, StatCard } from '../components/ui'
import { downloadOrdersCsv } from '../lib/csv'
import { isOverdue, trackingUrl } from '../lib/format'

type Dialog = { kind: 'create' } | { kind: 'edit' | 'update' | 'delete'; order: Order } | null

export default function OrgDashboard() {
  const { orgName } = useAuth()
  const toast = useToast()
  const qc = useQueryClient()

  const [dialog, setDialog] = useState<Dialog>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL')
  const [sort, setSort] = useState<SortKey>('newest')

  const ordersQ = useQuery({ queryKey: ['org', 'orders'], queryFn: () => getMyOrders(), refetchInterval: 60_000 })
  const statsQ = useQuery({ queryKey: ['org', 'stats'], queryFn: getOrgStats, refetchInterval: 60_000 })
  const refresh = () => qc.invalidateQueries({ queryKey: ['org'] })

  const orders = useMemo(() => ordersQ.data ?? [], [ordersQ.data])
  const searched = useMemo(() => orders.filter((o) => matchesSearch(o, search.trim())), [orders, search])
  const visible = useMemo(
    () => sortOrders(status === 'ALL' ? searched : searched.filter((o) => o.status === status), sort),
    [searched, status, sort],
  )
  const counts = useMemo(() => statusCounts(searched), [searched])

  const stats = statsQ.data
  const inProgress = stats ? stats.byStatus.PENDING + stats.byStatus.IN_TRANSIT + stats.byStatus.OUT_FOR_DELIVERY : undefined
  const lateCount = orders.filter((o) => isOverdue(o.estimatedDelivery, o.status)).length

  const del = useMutation({
    mutationFn: (o: Order) => deleteOrder(o.id),
    onSuccess: (_, o) => { toast(`Order ${o.trackingNumber} deleted`); setDialog(null); refresh() },
    onError: (e) => toast(errorMessage(e), 'error'),
  })

  return (
    <div className="min-h-screen">
      <AppHeader
        subtitle={orgName || 'Organization Portal'}
        actions={
          <>
            <button onClick={refresh} className="btn-ghost p-2" title="Refresh" aria-label="Refresh">
              <RefreshCw className={`h-4 w-4 ${ordersQ.isFetching ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={() => setDialog({ kind: 'create' })} className="btn-primary">
              <Plus className="h-4 w-4" /> <span className="hidden sm:inline">New order</span>
            </button>
          </>
        }
      />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total orders" value={stats?.total ?? '–'} icon={Package} hint={stats && `+${stats.createdLast7Days} this week`} onClick={() => setStatus('ALL')} active={status === 'ALL'} />
          <StatCard label="In progress" value={inProgress ?? '–'} icon={Truck} accent="bg-violet-50 text-violet-600" hint={lateCount > 0 ? <span className="text-amber-600">{lateCount} running late</span> : 'Pending + on the way'} />
          <StatCard label="Out for delivery" value={stats?.byStatus.OUT_FOR_DELIVERY ?? '–'} icon={TrendingUp} accent="bg-sky-50 text-sky-600" onClick={() => setStatus('OUT_FOR_DELIVERY')} active={status === 'OUT_FOR_DELIVERY'} />
          <StatCard label="Delivered" value={stats?.byStatus.DELIVERED ?? '–'} icon={CheckCircle2} accent="bg-emerald-50 text-emerald-600" hint={stats && `${stats.deliveredLast7Days} this week`} onClick={() => setStatus('DELIVERED')} active={status === 'DELIVERED'} />
        </div>

        <FilterBar
          search={search} onSearch={setSearch}
          status={status} onStatus={setStatus}
          sort={sort} onSort={setSort}
          counts={counts}
          right={
            <button className="btn-secondary" disabled={!visible.length} onClick={() => downloadOrdersCsv(visible, `orders-${new Date().toISOString().slice(0, 10)}.csv`)} title="Export the orders shown to CSV">
              <Download className="h-4 w-4" /> <span className="hidden sm:inline">Export</span>
            </button>
          }
        />

        {ordersQ.isLoading ? (
          <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
        ) : ordersQ.error ? (
          <ErrorBanner message={errorMessage(ordersQ.error)} />
        ) : orders.length === 0 ? (
          <EmptyState icon={Package} title="No orders yet">
            Create your first order to get a tracking number you can share with your customer.
            <div className="mt-4"><button className="btn-primary" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> New order</button></div>
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState icon={Package} title="No matching orders">Try a different search or status filter.</EmptyState>
        ) : (
          <div className="space-y-3">
            {visible.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                actions={
                  <>
                    <CopyButton text={trackingUrl(order.trackingNumber)} title="Copy customer tracking link" className="btn-ghost hidden p-2 sm:inline-flex" />
                    <a href={`/track/${order.trackingNumber}`} target="_blank" rel="noreferrer" className="btn-ghost hidden p-2 sm:inline-flex" title="Open public tracking page">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <button onClick={() => setDialog({ kind: 'edit', order })} className="btn-ghost p-2" title="Edit order" aria-label="Edit order">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => setDialog({ kind: 'delete', order })} className="btn-ghost p-2 hover:text-red-600" title="Delete order" aria-label="Delete order">
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button onClick={() => setDialog({ kind: 'update', order })} className="btn ml-1 bg-blue-50 px-3 py-1.5 text-blue-700 hover:bg-blue-100" title="Post an update">
                      <Send className="h-4 w-4" /> <span className="hidden md:inline">Update</span>
                    </button>
                  </>
                }
              />
            ))}
          </div>
        )}
      </main>

      {dialog?.kind === 'create' && (
        <OrderFormModal
          onClose={() => setDialog(null)}
          onSubmit={async (input) => { const o = await createOrder(input); refresh(); return o }}
        />
      )}
      {dialog?.kind === 'edit' && (
        <OrderFormModal
          order={dialog.order}
          onClose={() => setDialog(null)}
          onSubmit={async (input) => { const o = await updateOrder(dialog.order.id, input); toast('Order saved'); refresh(); return o }}
        />
      )}
      {dialog?.kind === 'update' && (
        <UpdateModal
          order={dialog.order}
          onClose={() => setDialog(null)}
          onSubmit={async (data) => { await addOrderUpdate(dialog.order.id, data); toast('Update posted'); refresh() }}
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
