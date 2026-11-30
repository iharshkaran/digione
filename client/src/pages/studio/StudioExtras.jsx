import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BarChart3, LockKeyhole, Sparkles, Store, Wallet } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useSession } from '../../lib/session.js';
import { authClient } from '../../lib/auth.js';
import { useToast } from '../../lib/toast.jsx';
import { compact, moneyShort } from '../../lib/format.js';
import { RevenueChart } from '../../components/RevenueChart.jsx';
import { ErrorState, PageLoader, SectionHeader } from '../../components/ui.jsx';

export function StudioAnalytics(){
  const [days,setDays]=useState(30);
  const {profile}=useSession();
  const stats=useQuery({queryKey:['seller-stats',days],queryFn:()=>api.get('/seller/stats',{days})});
  const sales=useQuery({queryKey:['seller-orders-for-ai'],queryFn:()=>api.get('/seller/orders',{limit:100})});
  const insights=useQuery({
    queryKey:['seller-ai-insights',days,stats.data?.revenueCents,sales.data?.length],
    enabled:Boolean(stats.data&&sales.data),
    queryFn:()=>api.post('/ai/analytics',{
      partner:{id:profile?.id||'seller',name:profile?.storeName||profile?.name||'Digione creator'},
      summary:{totalRevenue:stats.data.revenueCents/100,totalSales:stats.data.sales,totalProducts:stats.data.published},
      products:(stats.data.topProducts||[]).map(p=>({id:p.id,title:p.title,type:'digital product',price:(p.priceCents||0)/100,totalSales:p.sales,totalRevenue:p.revenueCents/100})),
      orders:(sales.data||[]).map(order=>({productTitle:order.title,partnerAmount:order.priceCents/100,createdAt:order.paidAt})),
    }),
  });
  if(stats.isPending||sales.isPending)return <PageLoader/>;
  if(stats.isError)return <ErrorState error={stats.error} retry={stats.refetch}/>;
  if(sales.isError)return <ErrorState error={sales.error} retry={sales.refetch}/>;
  const s=stats.data;
  const ai=insights.data?.data?.ai;
  return <div><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Seller performance</p><h2 className="mt-1 text-3xl">Analytics</h2><p className="mt-1 text-sm text-muted">Track your store performance and spot useful patterns.</p></div><div className="segmented">{[7,30,90].map(d=><button key={d} onClick={()=>setDays(d)} className={`segment ${days===d?'segment-active':''}`}>{d} days</button>)}</div></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><div className="card-brand p-5 text-white"><p className="text-sm text-white/70">Revenue · {days} days</p><p className="numeral mt-5 text-4xl">{moneyShort(s.periodRevenueCents)}</p><p className="mt-1 text-xs text-white/65">Lifetime {moneyShort(s.revenueCents)}</p></div>{[[`Sales · ${days} days`,compact(s.periodSales),'all time'],['Customers',compact(s.customers),'buyers'],['Views',compact(s.views),'product views']].map(([label,value,note])=><div key={label} className="card p-5"><p className="text-sm text-muted">{label}</p><p className="numeral mt-5 text-4xl">{value}</p><p className="mt-1 text-xs text-muted">{note}</p></div>)}</div>
    <section className="card mt-5 p-5 sm:p-7"><SectionHeader eyebrow="Daily trend" title="Revenue over time"/><RevenueChart series={s.series}/></section>
    <section className="mt-5 grid gap-4 lg:grid-cols-[1fr_340px]"><div className="card p-6"><div className="flex items-center gap-2"><BarChart3 className="size-5 text-iris"/><h3 className="text-lg font-semibold">Product performance</h3></div>{s.topProducts?.length?<div className="mt-4 space-y-4">{s.topProducts.map((p,i)=><div key={p.id} className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-full bg-wash text-xs text-muted">{i+1}</span><div className="min-w-0 flex-1"><Link className="line-clamp-1 font-medium hover:text-iris" to={`/products/${p.slug}`}>{p.title}</Link><p className="text-xs text-muted">{p.sales} sales · {compact(p.views)} views</p></div><span className="numeral text-sm">{moneyShort(p.revenueCents)}</span></div>)}</div>:<p className="mt-4 text-sm text-muted">Publish products to see performance here.</p>}</div>
      <aside className="card-dark relative overflow-hidden p-6"><Sparkles className="size-5 text-white"/><p className="mt-4 text-lg font-semibold text-white">AI sales insights</p>{insights.isPending?<p className="mt-2 text-sm text-white/65">Analyzing your sales and product data…</p>:insights.isError?<><p className="mt-2 text-sm leading-6 text-white/65">AI insights are temporarily unavailable.</p><button className="btn mt-3 bg-white/10 text-white" onClick={()=>insights.refetch()}>Try again</button></>:ai?<><p className="mt-2 text-sm leading-6 text-white/75">{ai.summary}</p><ul className="mt-4 space-y-3">{(ai.recommendations||[]).slice(0,3).map((item,i)=><li key={i} className="flex gap-2 text-sm leading-5 text-white/80"><span className="text-white">{i+1}.</span>{item}</li>)}</ul>{ai.growthOpportunity&&<p className="mt-4 border-t border-white/10 pt-4 text-sm leading-5 text-white/65"><strong className="text-white/85">Growth opportunity: </strong>{ai.growthOpportunity}</p>}</>:<p className="mt-2 text-sm leading-6 text-white/65">No analytics data is available yet.</p>}</aside>
    </section></div>
}

const emptyProfile = { storeName: '', bio: '', slug: '', website: '', youtube: '', instagram: '', linkedin: '', github: '', method: 'upi', upiId: '', accountHolderName: '', accountNumber: '', accountNumberMasked: '', ifscCode: '', ifscMasked: '' };

export function StudioSettings() {
  const { profile } = useSession();
  const toast = useToast();
  const qc = useQueryClient();
  const account = useQuery({ queryKey: ['account-profile'], queryFn: () => api.get('/me') });
  const saved = account.data?.user;
  const [form, setForm] = useState(emptyProfile);
  const [payoutAmount, setPayoutAmount] = useState('');
  const payoutHistory = useQuery({ queryKey: ['seller-payouts'], queryFn: () => api.get('/order/payouts') });
  const requestPayout = useMutation({ mutationFn: () => api.post('/order/payouts', { amount: Number(payoutAmount) }), onSuccess: async () => { setPayoutAmount(''); await qc.invalidateQueries({ queryKey: ['seller-payouts'] }); toast('Payout request sent for review'); }, onError: (e) => toast(e.message, { tone: 'error' }) });

  useEffect(() => {
    if (!saved) return;
    const partner = saved.partnerProfile ?? {};
    const payout = saved.paymentDetails ?? {};
    setForm({ ...emptyProfile, ...partner, ...(partner.socialLinks ?? {}), method: payout.method || 'upi', upiId: payout.upiId || '', accountHolderName: payout.accountHolderName || '', accountNumber: '', accountNumberMasked: payout.accountNumberMasked || '', ifscCode: '', ifscMasked: payout.ifscCode || '' });
  }, [saved]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const save = useMutation({
    mutationFn: () => api.patch('/me', {
      partnerProfile: { storeName: form.storeName, bio: form.bio, slug: form.slug, website: form.website, socialLinks: { youtube: form.youtube, instagram: form.instagram, linkedin: form.linkedin, github: form.github } },
      paymentDetails: { method: form.method, upiId: form.upiId, accountHolderName: form.accountHolderName, accountNumber: form.accountNumber, ifscCode: form.ifscCode },
    }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['account-profile'] }); await authClient.refresh(); toast('Store and payout settings saved'); },
  });

  if (account.isPending) return <PageLoader />;
  if (account.isError) return <ErrorState error={account.error} retry={account.refetch} />;
  return <div className="max-w-4xl">
    <Link to="/studio" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> Seller studio</Link>
    <p className="eyebrow mt-6">Seller account</p><h2 className="mt-1 text-3xl">Store settings</h2><p className="mt-1 text-sm text-muted">Set up your public creator profile and payout details.</p>
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="mt-5 grid gap-4 lg:grid-cols-2">
      <section className="card space-y-4 p-6">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-lilac text-iris"><Store className="size-5"/></span><div><h3 className="font-semibold">Public store</h3><p className="text-xs text-muted">What customers see on your creator page.</p></div></div>
        <div><label className="field-label">Store name</label><input className="input" value={form.storeName || profile?.storeName || ''} onChange={set('storeName')} placeholder="Northlight Studio" required minLength={2}/></div>
        <div><label className="field-label">Public profile URL</label><div className="flex items-center rounded-2xl bg-wash pl-3"><span className="shrink-0 text-sm text-muted">digione.com/creators/</span><input className="min-w-0 flex-1 bg-transparent py-3 pr-3 text-sm outline-none" value={form.slug} onChange={set('slug')} placeholder="your-studio"/></div>{form.slug && <Link to={`/creators/${form.slug}`} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-iris hover:underline">Preview public creator page <ArrowUpRight className="size-3.5"/></Link>}</div>
        <div><label className="field-label">Short bio</label><textarea className="input min-h-24" value={form.bio || profile?.bio || ''} onChange={set('bio')} placeholder="What do you make?" maxLength={500}/></div>
        <div><label className="field-label">Website</label><input className="input" value={form.website} onChange={set('website')} placeholder="https://"/></div>
        <div className="border-t border-line pt-4"><p className="eyebrow">Social links</p></div>
        {[['youtube','YouTube'],['instagram','Instagram'],['linkedin','LinkedIn'],['github','GitHub']].map(([key,label]) => <div key={key}><label className="field-label">{label}</label><input className="input" value={form[key]} onChange={set(key)} placeholder="https://"/></div>)}
      </section>
      <section className="card space-y-4 p-6">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-success/10 text-success"><Wallet className="size-5"/></span><div><h3 className="font-semibold">Payout details</h3><p className="text-xs text-muted">Saved securely to your Digione account.</p></div></div>
        <div><label className="field-label">Payout method</label><select className="input" value={form.method} onChange={set('method')}><option value="upi">UPI</option><option value="bank">Bank transfer</option></select></div>
        {form.method === 'upi' ? <div><label className="field-label">UPI ID</label><input className="input" value={form.upiId} onChange={set('upiId')} placeholder="name@bank"/></div> : <><div><label className="field-label">Account holder name</label><input className="input" value={form.accountHolderName} onChange={set('accountHolderName')} placeholder="Account holder"/></div><div><label className="field-label">Account number</label><input className="input" value={form.accountNumber} onChange={set('accountNumber')} inputMode="numeric" placeholder={form.accountNumberMasked || 'Account number'}/><p className="field-hint">Leave blank to keep the saved account ending {form.accountNumberMasked || '—'}.</p></div><div><label className="field-label">IFSC code</label><input className="input" value={form.ifscCode} onChange={set('ifscCode')} placeholder={form.ifscMasked || 'BANK0123456'}/></div></>}
        <p className="flex gap-2 rounded-xl bg-wash p-3 text-xs leading-5 text-ink-soft"><LockKeyhole className="mt-0.5 size-4 shrink-0"/>Saved bank details are returned masked and never displayed in full.</p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-2"><p className="text-xs text-muted">Signed in as {profile?.name ?? 'Digione creator'}</p><button className="btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</button></div>
      {save.isError && <p className="text-sm text-danger lg:col-span-2">{save.error.message}</p>}
    </form>
    <section className="card mt-5 p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">Seller settlements</p><h3 className="mt-1 text-xl font-semibold">Payout requests</h3><p className="mt-1 text-sm text-muted">Available balance: {moneyShort(Math.round((payoutHistory.data?.availableAmount ?? 0) * 100))}. Minimum request ₹{payoutHistory.data?.minimumAmount ?? 100}.</p></div><form className="flex items-end gap-2" onSubmit={(e)=>{e.preventDefault();requestPayout.mutate()}}><div><label className="field-label" htmlFor="payout-amount">Amount (₹)</label><input id="payout-amount" className="input w-36" type="number" min="100" step="1" max={payoutHistory.data?.availableAmount ?? 0} value={payoutAmount} onChange={(e)=>setPayoutAmount(e.target.value)} required/></div><button className="btn-primary" disabled={requestPayout.isPending||!payoutHistory.data?.availableAmount}>{requestPayout.isPending?'Sending…':'Request payout'}</button></form></div>{payoutHistory.isError&&<p className="mt-3 text-sm text-danger">{payoutHistory.error.message}</p>}{payoutHistory.data?.payouts?.length?<div className="mt-5 divide-y divide-line border-t border-line">{payoutHistory.data.payouts.map((p)=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-medium">{moneyShort(Math.round(Number(p.amount)*100))} · {p.method === 'upi' ? 'UPI' : 'Bank transfer'}</p><p className="text-xs text-muted">{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : ''}{p.reference ? ` · ${p.reference}` : ''}</p></div><span className="badge bg-wash">{p.status}</span></div>)}</div>:<p className="mt-5 border-t border-line pt-4 text-sm text-muted">No payout requests yet.</p>}{requestPayout.isError&&<p className="mt-3 text-sm text-danger">{requestPayout.error.message}</p>}</section>
  </div>;
}
