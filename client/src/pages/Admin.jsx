import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Building2, CircleDollarSign, ShieldAlert, Store, Users } from 'lucide-react';
import { useSession } from '../lib/session.js';
import { api } from '../lib/api.js';
import { compact, moneyShort } from '../lib/format.js';
import { EmptyState, ErrorState, PageLoader, SectionHeader } from '../components/ui.jsx';

export default function Admin() {
  const { user } = useSession();
  const qc = useQueryClient();
  const toggleStatus = useMutation({ mutationFn: ({ id, isActive }) => api.patch(`/auth/partner/${id}/toggle-status`, { isActive }), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-overview'] }) });
  const resetRevenue = useMutation({ mutationFn: ({ id }) => api.patch(`/auth/partner/${id}/reset-revenue`, {}), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-overview'] }) });
  const sendPayout = useMutation({ mutationFn: ({ id }) => api.post(`/order/partner-payments/${id}/send`, {}), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-partner-payments'] }) });
  const overview = useQuery({ queryKey: ['admin-overview'], queryFn: () => api.get('/admin/overview'), enabled: user?.role === 'admin' });
  const orders = useQuery({ queryKey: ['admin-orders'], queryFn: () => api.get('/order/all'), enabled: user?.role === 'admin' });
  const payments = useQuery({ queryKey: ['admin-partner-payments'], queryFn: () => api.get('/order/partner-payments'), enabled: user?.role === 'admin' });

  if (user?.role !== 'admin') return <div className="container-page max-w-2xl pt-12"><EmptyState icon={ShieldAlert} title="Admin access required" action={<Link to="/" className="btn-primary">Back to Digione</Link>}>This workspace is restricted to Digione administrators.</EmptyState></div>;
  if (overview.isPending || orders.isPending || payments.isPending) return <div className="container-page pt-10"><PageLoader/></div>;
  if (overview.isError) return <div className="container-page pt-10"><ErrorState error={overview.error} retry={overview.refetch}/></div>;
  if (orders.isError) return <div className="container-page pt-10"><ErrorState error={orders.error} retry={orders.refetch}/></div>;
  if (payments.isError) return <div className="container-page pt-10"><ErrorState error={payments.error} retry={payments.refetch}/></div>;

  const data = overview.data;
  const allOrders = orders.data?.orders ?? [];
  const payouts = payments.data?.payments ?? [];
  const pendingPayouts = payouts.filter((item) => ['requested', 'pending', 'processing'].includes(String(item.status).toLowerCase()));
  const successfulOrders = allOrders.filter((item) => item.paymentStatus === 'success');
  const cards = [
    [Users, 'Creators', compact(data.metrics.creators)],
    [Store, 'Published products', compact(data.metrics.publishedProducts)],
    [CircleDollarSign, 'Completed sales', compact(successfulOrders.length)],
    [Building2, 'Pending payouts', compact(pendingPayouts.length)],
  ];

  return <div className="container-page pt-8">
    <p className="eyebrow">Operations</p>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="mt-1 text-[42px] tracking-[-0.04em]">Admin workspace</h1><p className="mt-2 text-ink-soft">Marketplace activity, creators and payout history from Digione.</p></div><span className="badge bg-success/10 text-success">Live data</span></div>
    <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([Icon, label, value])=><section key={label} className="card p-5"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-lilac text-iris"><Icon className="size-5"/></span><p className="text-sm text-muted">{label}</p></div><p className="numeral mt-5 text-4xl">{value}</p><p className="mt-1 text-xs text-muted">{label === 'Completed sales' ? `${moneyShort(data.metrics.revenueCents)} marketplace revenue` : 'Current marketplace records'}</p></section>)}</div>
    <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_350px]">
      <section className="card overflow-hidden"><div className="border-b border-line p-5"><SectionHeader eyebrow="Marketplace operations" title="Creators"/></div>
        {data.creators.length ? <div className="divide-y divide-line">{data.creators.slice(0, 8).map((creator)=><div key={creator.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-medium">{creator.name} <span className={`badge ml-2 ${creator.isActive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>{creator.isActive ? 'Active' : 'Suspended'}</span></p><p className="text-sm text-muted">{creator.email}{creator.slug ? ` · /creators/${creator.slug}` : ''}</p></div><div className="text-right text-sm"><p>{compact(creator.totalSales)} sales</p><p className="text-muted">{moneyShort(Math.round(creator.totalRevenue * 100))} earned</p><div className="mt-2 flex justify-end gap-2"><button className="btn-quiet btn-sm" disabled={toggleStatus.isPending} onClick={()=>toggleStatus.mutate({id:creator.id,isActive:!creator.isActive})}>{creator.isActive?'Suspend':'Activate'}</button><button className="btn-quiet btn-sm" onClick={()=>{if(window.confirm(`Reset the displayed revenue for ${creator.name}?`))resetRevenue.mutate({id:creator.id})}}>Reset revenue</button></div></div></div>)}</div> : <div className="p-8 text-center text-sm text-muted">No creator accounts yet.</div>}
      </section>
      <aside className="card-dark p-6"><CircleDollarSign className="size-5 text-white"/><h2 className="mt-4 text-xl text-white">Payout activity</h2><p className="mt-2 text-sm leading-6 text-white/65">{pendingPayouts.length ? `${pendingPayouts.length} payouts are pending review.` : 'No pending payouts. Completed payout records appear below.'}</p><p className="mt-5 text-3xl font-semibold text-white">{payouts.length}</p><p className="text-sm text-white/55">Recorded payouts</p></aside>
    </div>
    <section className="card mt-5 overflow-hidden"><div className="border-b border-line p-5"><SectionHeader eyebrow="Transactions" title="Recent orders" to="/account/orders" action={<span className="inline-flex items-center gap-1 text-sm text-muted">Purchase history <ArrowUpRight className="size-4"/></span>}/></div>
      {allOrders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-wash text-muted"><tr><th className="px-5 py-3 font-medium">Product</th><th className="px-5 py-3 font-medium">Customer</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Seller share</th><th className="px-5 py-3 text-right font-medium">Date</th></tr></thead><tbody className="divide-y divide-line">{allOrders.slice(0, 10).map((order)=><tr key={order._id}><td className="px-5 py-3 font-medium">{order.productTitle}</td><td className="px-5 py-3 text-muted">{order.customerName || order.customerEmail}</td><td className="px-5 py-3"><span className="badge bg-wash">{order.paymentStatus}</span></td><td className="px-5 py-3 text-right">{moneyShort(Math.round(Number(order.partnerAmount || 0) * 100))}</td><td className="px-5 py-3 text-right text-muted">{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div> : <div className="p-8 text-center text-sm text-muted">No order records yet.</div>}
    </section>
    <section className="card mt-5 overflow-hidden"><div className="border-b border-line p-5"><SectionHeader eyebrow="Seller settlements" title="Payout history"/></div>
      {payouts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-wash text-muted"><tr><th className="px-5 py-3 font-medium">Creator</th><th className="px-5 py-3 font-medium">Method</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 text-right font-medium">Amount</th><th className="px-5 py-3 text-right font-medium">Date</th><th className="px-5 py-3">Action</th></tr></thead><tbody className="divide-y divide-line">{payouts.slice(0, 10).map((item)=><tr key={item._id}><td className="px-5 py-3"><p className="font-medium">{item.partnerName}</p><p className="text-xs text-muted">{item.partnerEmail}</p></td><td className="px-5 py-3 text-muted">{item.method || '—'}</td><td className="px-5 py-3"><span className="badge bg-wash">{item.status}</span></td><td className="px-5 py-3 text-right">{moneyShort(Math.round(Number(item.amount || 0) * 100))}</td><td className="px-5 py-3 text-right text-muted">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</td><td className="px-5 py-3">{['requested','pending'].includes(item.status) && <button className="btn-primary btn-sm" disabled={sendPayout.isPending} onClick={()=>sendPayout.mutate({id:item._id})}>Send via RazorpayX</button>}</td></tr>)}</tbody></table>{sendPayout.isError&&<p className="p-4 text-sm text-danger">{sendPayout.error.message}</p>}</div> : <div className="p-8 text-center text-sm text-muted">No payout records yet.</div>}
    </section>
  </div>;
}
