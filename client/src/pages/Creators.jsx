import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, Store } from 'lucide-react';
import { api } from '../lib/api.js';
import { Avatar, EmptyState, ErrorState, PageLoader, SectionHeader } from '../components/ui.jsx';
import { ProductGrid } from '../components/ProductCard.jsx';

const creatorSlug=(value='')=>String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

export function Creators() {
  const products=useQuery({queryKey:['products',{limit:48}],queryFn:()=>api.get('/products',{limit:48})});
  if(products.isPending)return <div className="container-page pt-10"><PageLoader/></div>;
  if(products.isError)return <div className="container-page pt-10"><ErrorState error={products.error} retry={products.refetch}/></div>;
  const all=products.data.items??[]; const creators=[...new Map(all.map(p=>[p.seller?.id,{id:p.seller?.id,name:p.seller?.name||'Independent studio',products:all.filter(x=>x.seller?.id===p.seller?.id)}])).values()].filter(c=>c.id);
  return <div className="container-page pt-8"><p className="eyebrow">Independent studios</p><h1 className="mt-1 text-[42px] leading-none tracking-[-0.045em] sm:text-[56px]">Meet the creators.</h1><p className="mt-4 max-w-2xl text-ink-soft">Discover the people and small studios behind the digital products on Digione.</p>{creators.length?<div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{creators.map(c=><Link key={c.id} to={`/creators/${creatorSlug(c.name)}`} className="card group p-6 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]"><div className="flex items-center gap-4"><Avatar name={c.name} className="size-14 text-base"/><div className="min-w-0"><p className="eyebrow">Creator</p><h2 className="truncate text-xl font-semibold">{c.name}</h2><p className="text-sm text-muted">{c.products.length} products</p></div><ArrowUpRight className="ml-auto size-4 text-muted group-hover:text-iris"/></div><p className="mt-5 line-clamp-2 min-h-10 text-sm leading-5 text-ink-soft">Independent creator sharing useful digital tools and resources.</p><div className="mt-5 flex flex-wrap gap-2">{c.products.slice(0,3).map(p=><span key={p.id} className="chip">{p.category?.name??'Digital goods'}</span>)}</div></Link>)}</div>:<div className="mt-8"><EmptyState icon={Store} title="Creator profiles are on the way">Creators with published products will appear here.</EmptyState></div>}</div>;
}

export function CreatorProfile() {
  const {creatorId:creatorRoute}=useParams();
  const products=useQuery({queryKey:['creator-products'],queryFn:()=>api.get('/products',{limit:48})});
  if(products.isPending)return <div className="container-page pt-10"><PageLoader/></div>;
  if(products.isError)return <div className="container-page pt-10"><ErrorState error={products.error} retry={products.refetch}/></div>;
  const all=products.data.items??[];const group=[...new Map(all.map(p=>[p.seller?.id,{id:p.seller?.id,name:p.seller?.name||'Independent studio',products:all.filter(x=>x.seller?.id===p.seller?.id)}])).values()];const creator=group.find(c=>creatorSlug(c.name)===creatorRoute);
  if(!creator)return <div className="container-page pt-10"><EmptyState icon={Store} title="Creator not found" action={<Link className="btn-primary" to="/creators">Browse creators</Link>}>This profile may have moved or is not available yet.</EmptyState></div>;
  const sales=creator.products.reduce((n,p)=>n+(p.salesCount??0),0);
  return <div className="container-page pt-8"><Link to="/creators" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> All creators</Link><section className="card mt-5 overflow-hidden"><div className="h-32" style={{background:'var(--gradient-brand)'}}/><div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-end sm:p-8"><Avatar name={creator.name} className="-mt-16 size-24 border-4 border-white text-2xl"/><div className="min-w-0 flex-1"><p className="eyebrow">Independent studio</p><h1 className="mt-1 text-3xl tracking-[-0.035em]">{creator.name}</h1><p className="mt-2 max-w-2xl text-ink-soft">A creator on Digione sharing digital goods for people who build.</p></div><div className="flex flex-wrap gap-3 text-sm text-muted"><span>{creator.products.length} products</span><span>·</span><span>{sales} sales</span></div></div></section><div className="mt-10"><SectionHeader eyebrow="Creator shelf" title={`Products by ${creator.name}`}/>{creator.products.length?<ProductGrid products={creator.products}/>:<EmptyState icon={Store} title="No published products yet">This creator has not listed products yet.</EmptyState>}</div></div>;
}
