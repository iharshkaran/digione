import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, BookOpen, Clock3, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';
import { ProductGrid } from '../components/ProductCard.jsx';
import { EmptyState, ErrorState, PageLoader, SectionHeader, Spinner } from '../components/ui.jsx';

export default function LearningPath() {
  const [goal, setGoal] = useState('');
  const [level, setLevel] = useState('beginner');
  const [weeks, setWeeks] = useState(4);
  const products = useQuery({ queryKey: ['products', { limit: 48 }], queryFn: () => api.get('/products', { limit: 48 }) });
  const catalog = products.data?.items ?? [];
  const plan = useMutation({ mutationFn: (input) => api.post('/ai/learning-path', input) });
  const recommended = useMemo(() => {
    const ids = new Set((plan.data?.plan?.milestones ?? []).flatMap((milestone) => milestone.productIds ?? []));
    return catalog.filter((item) => ids.has(item.id));
  }, [catalog, plan.data]);

  if (products.isPending) return <div className="container-page pt-10"><PageLoader/></div>;
  if (products.isError) return <div className="container-page pt-10"><ErrorState error={products.error} retry={products.refetch}/></div>;

  const submit = (event) => {
    event.preventDefault();
    plan.mutate({
      goal, level, weeks, hoursPerWeek: 5,
      products: catalog.map((product) => ({
        id: product.id,
        title: product.title,
        description: product.tagline || product.title,
        type: product.category?.slug || 'digital-product',
        price: (product.price?.finalCents ?? 0) / 100,
        features: (product.tags ?? []).join(', '),
      })),
    });
  };

  return <div className="container-page pt-8">
    <Link to="/assistant" className="btn-quiet btn-sm"><ArrowLeft className="size-4"/> Assistant</Link>
    <div className="mt-5 grid gap-5 lg:grid-cols-[.85fr_1.15fr]">
      <section className="card-dark relative overflow-hidden p-7 sm:p-9"><div className="hatch pointer-events-none absolute -right-12 -top-10 size-64 rounded-full text-white opacity-20"/><p className="relative flex items-center gap-2 text-sm text-white/70"><Sparkles className="size-4"/> AI learning path planner</p><h1 className="relative mt-4 text-[42px] leading-[1.02] tracking-[-0.045em] text-white sm:text-[54px]">Turn a goal into a plan.</h1><p className="relative mt-4 max-w-lg leading-7 text-white/70">Get an AI-generated weekly roadmap with practical exercises and relevant Digione catalog resources.</p><div className="relative mt-7 flex gap-3 rounded-2xl bg-white/10 p-4 text-sm text-white/80"><BookOpen className="mt-0.5 size-5 shrink-0"/><p>Set a skill goal, starting level and pace. The plan uses published products in the current catalog.</p></div></section>
      <form className="card space-y-5 p-6 sm:p-8" onSubmit={submit}>
        <div><label className="field-label" htmlFor="learning-goal">What do you want to learn?</label><input id="learning-goal" className="input" value={goal} onChange={(e)=>{setGoal(e.target.value);plan.reset()}} placeholder="e.g. Build a React app with a Node backend" maxLength={180} required/></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className="field-label" htmlFor="learning-level">Starting level</label><select id="learning-level" className="input" value={level} onChange={(e)=>setLevel(e.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></div><div><label className="field-label" htmlFor="learning-weeks">Timeframe</label><select id="learning-weeks" className="input" value={weeks} onChange={(e)=>setWeeks(Number(e.target.value))}>{[2,4,6,8,12].map((n)=><option key={n} value={n}>{n} weeks</option>)}</select></div></div>
        {plan.isError && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger" role="alert">{plan.error.message}</p>}
        <button className="btn-primary btn-lg w-full" disabled={plan.isPending || catalog.length === 0}>{plan.isPending ? <Spinner className="size-4 text-white"/> : <Sparkles className="size-4"/>}{plan.isPending ? 'Building your roadmap…' : 'Build my learning path'}</button>
        <p className="text-center text-xs text-muted">AI-generated from your goal and the live product catalog · about 5 study hours per week</p>
      </form>
    </div>
    {plan.data?.plan && <section className="mt-12"><SectionHeader eyebrow={`${level} · ${weeks} weeks`} title={plan.data.plan.title}/><p className="-mt-3 mb-6 max-w-3xl text-ink-soft">{plan.data.plan.summary}</p><ol className="grid gap-3 md:grid-cols-2">{plan.data.plan.milestones.map((milestone, index)=><li key={`${milestone.week}-${index}`} className="card flex gap-4 p-5"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-lilac text-sm font-semibold text-iris">{index+1}</span><div className="min-w-0"><p className="eyebrow flex items-center gap-1"><Clock3 className="size-3"/> Week {milestone.week}</p><h2 className="mt-1 font-semibold">{milestone.title}</h2><p className="mt-2 text-sm leading-5 text-ink-soft">{milestone.outcome}</p><p className="mt-2 text-sm leading-5"><span className="font-medium">Practice: </span>{milestone.practice}</p>{(milestone.productIds ?? []).flatMap((id)=>catalog.filter((item)=>item.id===id)).map((resource)=><Link key={resource.id} to={`/products/${resource.slug}`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-iris hover:underline">Explore {resource.title}<ArrowRight className="size-3.5"/></Link>)}</div></li>)}</ol><p className="mt-4 text-xs text-muted">Review each product page for its format, compatibility and requirements before using it.</p></section>}
    {plan.data?.plan && <div className="mt-12"><SectionHeader eyebrow="From the Digione catalog" title="Recommended resources" to="/browse"/>{recommended.length ? <ProductGrid products={recommended}/> : <EmptyState icon={BookOpen} title="No catalog products were selected">Your AI roadmap is ready. Browse the catalog for additional learning resources.</EmptyState>}</div>}
  </div>;
}
