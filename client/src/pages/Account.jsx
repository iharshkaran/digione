import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BookOpen, Check, CircleUserRound, LockKeyhole, LogOut, Receipt, Settings2, ShoppingBag, Store, Trash2 } from 'lucide-react';
import { useSession, signOut } from '../lib/session.js';
import { authClient } from '../lib/auth.js';
import { api } from '../lib/api.js';
import { useCart } from '../lib/cart.jsx';
import { useToast } from '../lib/toast.jsx';
import { Avatar, Spinner } from '../components/ui.jsx';

const links = [
  ['/account/profile', 'Profile details', 'Update your display name and see your account details.', CircleUserRound],
  ['/account/security', 'Security', 'Password recovery and sign-in session controls.', LockKeyhole],
  ['/account/settings', 'Shopping preferences', 'Choose what Digione saves in this browser.', Settings2],
  ['/orders', 'Purchase history', 'View receipts and digital orders.', Receipt],
  ['/library', 'Product library', 'Return to products you own.', BookOpen],
];

export function AccountOverview() {
  const { user, profile } = useSession();
  const displayName = profile?.name || user?.name;
  const navigate = useNavigate();
  if (!user) return <div className="container-page pt-10"><section className="card p-8 text-center"><h1 className="text-3xl">Your account</h1><p className="mt-2 text-muted">Sign in to view your account dashboard.</p><Link className="btn-primary mt-5" to="/sign-in">Sign in</Link></section></div>;
  return <div className="container-page pt-8">
    <p className="eyebrow mb-2">Account</p><h1 className="text-[40px] leading-none tracking-[-0.04em] sm:text-[52px]">Your account</h1>
    <section className="card mt-7 flex flex-wrap items-center gap-4 p-6 sm:p-8">
      <Avatar name={displayName ?? user.email} src={user.image} className="size-16 text-lg" />
      <div className="min-w-0 flex-1"><p className="eyebrow">Welcome back</p><h2 className="mt-1 text-2xl">{displayName ?? 'Digione member'}</h2><p className="mt-1 text-sm text-muted">{user.email}</p></div>
      <div className="flex gap-2"><Link className="btn-ghost btn-sm" to="/browse">Explore products</Link>{profile?.isSeller ? <Link className="btn-primary btn-sm" to="/studio"><Store className="size-4"/> Seller studio</Link> : <button className="btn-primary btn-sm" onClick={() => navigate('/studio')}><Store className="size-4"/> Start selling</button>}</div>
    </section>
    <div className="mt-8 flex items-end justify-between"><div><p className="eyebrow">Manage</p><h2 className="mt-1 text-3xl">Account shortcuts</h2></div></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{links.map(([to,title,description,Icon])=><Link key={to} to={to} className="card group p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"><div className="flex items-center justify-between"><span className="grid size-10 place-items-center rounded-xl bg-lilac text-iris"><Icon className="size-5"/></span><ArrowUpRight className="size-4 text-muted transition group-hover:text-iris"/></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-1 text-sm leading-6 text-muted">{description}</p></Link>)}</div>
    <aside className="card-dark mt-6 flex flex-wrap items-center justify-between gap-4 p-6"><div><p className="text-lg font-semibold text-white">Need help with a purchase?</p><p className="mt-1 text-sm text-white/60">Find answers about your account, orders and downloads.</p></div><Link to="/help" className="btn bg-white text-ink">Visit help <ArrowUpRight className="size-4"/></Link></aside>
  </div>;
}

export function AccountProfile() {
  const { user, profile } = useSession();
  const [name,setName]=useState(profile?.name || user?.name || '');
  const toast=useToast();
  const save=useMutation({mutationFn:()=>api.patch('/me',{name:name.trim()}),onSuccess:async()=>{await authClient.refresh();toast('Profile saved')}});
  return <div className="container-page max-w-3xl pt-8"><Link to="/account" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> Account</Link><p className="eyebrow mt-7">Personal details</p><h1 className="mt-1 text-[40px] tracking-[-0.04em]">Profile</h1><p className="mt-2 text-ink-soft">Manage the details shown with your Digione account.</p>
    <form className="card mt-6 space-y-5 p-6 sm:p-8" onSubmit={(e)=>{e.preventDefault();save.mutate();}}><div className="flex items-center gap-4 border-b border-line pb-5"><Avatar name={name || user?.email || 'Member'} src={user?.image} className="size-14 text-base"/><div><p className="font-semibold">{name || 'Your name'}</p><p className="text-sm text-muted">{user?.email ?? 'Sign in to edit your profile'}</p></div></div><div><label className="field-label" htmlFor="profile-name">Display name</label><input id="profile-name" className="input" value={name} onChange={(e)=>setName(e.target.value)} minLength={2} maxLength={80} required disabled={!user}/></div><div><label className="field-label" htmlFor="profile-email">Email address</label><input id="profile-email" className="input bg-wash" value={user?.email ?? ''} readOnly/><p className="field-hint">Your sign-in email is managed by your authentication provider.</p></div>{save.isError&&<p className="text-sm text-danger">{save.error.message}</p>}<button className="btn-primary" disabled={!user||save.isPending||name.trim()===(profile?.name??user?.name??'')}>{save.isPending?<Spinner className="size-4 text-white"/>:<Check className="size-4"/>} Save changes</button></form>
  </div>;
}

export function AccountSecurity() {
  const {user}=useSession(); const toast=useToast(); const queryClient=useQueryClient(); const qcSignOut=async()=>{await signOut(queryClient);window.location.assign('/')};
  const reset=useMutation({mutationFn:async()=>{const result=await authClient.requestPasswordReset({email:user?.email});if(result.error)throw new Error(result.error.message);return result.data},onSuccess:()=>toast('If password sign-in is enabled, a reset link will be sent.'),onError:e=>toast(e.message,{tone:'error'})});
  const deactivate=useMutation({mutationFn:()=>api.post('/auth/account/deactivate',{}),onSuccess:()=>{queryClient.clear();window.location.assign('/')},onError:e=>toast(e.message,{tone:'error'})});
  const remove=useMutation({mutationFn:()=>api.del('/auth/account'),onSuccess:()=>{queryClient.clear();window.location.assign('/')},onError:e=>toast(e.message,{tone:'error'})});
  return <div className="container-page max-w-3xl pt-8"><Link to="/account" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> Account</Link><p className="eyebrow mt-7">Account protection</p><h1 className="mt-1 text-[40px] tracking-[-0.04em]">Security</h1><p className="mt-2 text-ink-soft">Manage password recovery and the current sign-in session.</p><section className="card mt-6 p-6 sm:p-8"><div className="flex gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-lilac text-iris"><LockKeyhole className="size-5"/></span><div className="flex-1"><h2 className="text-lg font-semibold">Password recovery</h2><p className="mt-1 text-sm text-muted">Send a reset link to {user?.email ?? 'your account email'}.</p><button className="btn-primary mt-5" onClick={()=>reset.mutate()} disabled={!user||reset.isPending}>{reset.isPending?<Spinner className="size-4 text-white"/>:null} Send reset link</button><p className="mt-4 rounded-2xl bg-wash p-4 text-sm leading-6 text-ink-soft">Google-only accounts can continue signing in with Google. Password reset applies to accounts with password sign-in enabled.</p></div></div></section><section className="card mt-4 flex flex-wrap items-center justify-between gap-4 p-6"><div><p className="font-semibold">Current browser session</p><p className="mt-1 text-sm text-muted">{user?.email ? `Signed in as ${user.email}` : 'You are not signed in.'}</p></div><button className="btn-ghost" onClick={qcSignOut} disabled={!user}><LogOut className="size-4"/> Sign out</button></section><section className="card mt-4 border border-warn/30 p-6"><p className="eyebrow text-danger">Account actions</p><h2 className="mt-1 text-xl font-semibold">Deactivate or delete your account</h2><p className="mt-2 text-sm leading-6 text-muted">Deactivation signs you out and disables sign-in. Deletion permanently removes your account profile. Existing order and product records may remain for marketplace history.</p><div className="mt-5 flex flex-wrap gap-3"><button className="btn-ghost" disabled={!user||deactivate.isPending||remove.isPending} onClick={()=>{if(window.confirm('Deactivate your Digione account? You will be signed out.'))deactivate.mutate()}}>{deactivate.isPending?<Spinner className="size-4"/>:'Deactivate account'}</button><button className="btn-ghost text-danger" disabled={!user||deactivate.isPending||remove.isPending} onClick={()=>{if(window.confirm('Permanently delete your Digione account? This cannot be undone.'))remove.mutate()}}>{remove.isPending?<Spinner className="size-4"/>:<Trash2 className="size-4"/>} Delete account</button></div>{(deactivate.isError||remove.isError)&&<p className="mt-3 text-sm text-danger">{(deactivate.error||remove.error).message}</p>}</section></div>;
}

export function AccountPreferences() {
  const cart=useCart();
  const [remember,setRemember]=useState(()=>localStorage.getItem('digione.cart.remember')!=='false');
  const toast=useToast();
  const toggle=(enabled)=>{setRemember(enabled);localStorage.setItem('digione.cart.remember',String(enabled));if(enabled)localStorage.setItem('facet.cart.v1',JSON.stringify(cart.items));else localStorage.removeItem('facet.cart.v1');toast(enabled?'Cart will be saved on this browser':'Cart will only stay for this session');window.dispatchEvent(new Event('digione-cart-preference'))};
  const clear=()=>{cart.clear();localStorage.removeItem('facet.cart.v1');toast('Cart cleared')};
  return <div className="container-page max-w-3xl pt-8"><Link to="/account" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> Account</Link><p className="eyebrow mt-7">Preferences</p><h1 className="mt-1 text-[40px] tracking-[-0.04em]">Shopping settings</h1><p className="mt-2 text-ink-soft">Choose what Digione remembers on this device.</p><section className="card mt-6 p-6 sm:p-8"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-lilac text-iris"><ShoppingBag className="size-5"/></span><div><h2 className="font-semibold">Remember my cart</h2><p className="text-sm text-muted">Keep items in this browser between visits.</p></div></div><label className="mt-6 flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-wash p-4"><span><span className="block font-medium">Save cart locally</span><span className="mt-1 block text-sm text-muted">This preference only applies to this device.</span></span><input type="checkbox" className="sr-only" checked={remember} onChange={e=>toggle(e.target.checked)}/><span className={`relative h-6 w-11 rounded-full transition ${remember?'bg-iris':'bg-line-strong'}`}><span className={`absolute top-1 size-4 rounded-full bg-white shadow transition ${remember?'left-6':'left-1'}`}/></span></label><div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4"><p className="text-sm"><strong>{cart.count} {cart.count===1?'item':'items'}</strong><span className="block text-muted">Remove the current cart from this device.</span></p><button className="btn-ghost btn-sm" onClick={clear} disabled={!cart.count}><Trash2 className="size-4"/> Clear cart</button></div><div className="mt-6 border-t border-line pt-5"><p className="font-semibold">Account shortcuts</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><Link className="btn-quiet justify-between" to="/account/profile">Profile <ArrowUpRight className="size-4"/></Link><Link className="btn-quiet justify-between" to="/account/security">Security <ArrowUpRight className="size-4"/></Link></div></div></section></div>;
}
