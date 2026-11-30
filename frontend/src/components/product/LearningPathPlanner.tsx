import { useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Clock3, LoaderCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Product } from "./Types";
import api from "@/utils/axios";

type LearningMilestone = {
  week: number;
  title: string;
  outcome: string;
  practice: string;
  productIds: string[];
};

type LearningPlan = {
  title: string;
  summary: string;
  milestones: LearningMilestone[];
};

interface LearningPathPlannerProps {
  products: Product[];
  loading: boolean;
  onBack: () => void;
  onOpenProduct: (slug: string) => void;
}

export default function LearningPathPlanner({ products, loading, onBack, onOpenProduct }: LearningPathPlannerProps) {
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState("beginner");
  const [weeks, setWeeks] = useState("4");
  const [hoursPerWeek, setHoursPerWeek] = useState("5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<LearningPlan | null>(null);
  const productById = useMemo(() => new Map(products.map((product) => [product._id ?? product.slug, product])), [products]);

  const generatePlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanGoal = goal.trim();
    if (!cleanGoal || busy || loading) return;
    setBusy(true);
    setError("");
    setPlan(null);
    try {
      const { data } = await api.post("/api/ai/learning-path", {
        goal: cleanGoal,
        level,
        weeks: Number(weeks),
        hoursPerWeek: Number(hoursPerWeek),
        products: products.filter((product) => product.status === "published").slice(0, 50).map((product) => ({
          id: product._id ?? product.slug,
          title: product.title,
          description: product.description,
          type: product.type,
          price: product.price,
          features: product.features,
          compatibility: product.compatibility,
          includedFiles: product.includedFiles,
          fileFormats: product.fileFormats,
        })),
      });
      if (!data?.plan || !Array.isArray(data.plan.milestones) || data.plan.milestones.length === 0) {
        throw new Error("The planner could not create a learning path. Try a more specific goal.");
      }
      setPlan(data.plan as LearningPlan);
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message ?? requestError?.message ?? "The planner is unavailable right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl">
      <button type="button" onClick={onBack} className="mb-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to product finder
      </button>

      <section className="overflow-hidden rounded-3xl border border-white bg-white shadow-sm">
        <div className="bg-gradient-to-br from-violet-700 via-indigo-700 to-slate-900 px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-2 text-sm font-medium text-violet-100"><Sparkles className="h-4 w-4" /> SelloraAI Learning Path Planner</div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Turn a skill goal into a plan</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-indigo-100">Get a week-by-week roadmap with practical exercises and relevant resources from the SelloraAI catalog.</p>
        </div>

        <form onSubmit={generatePlan} className="grid gap-4 p-5 sm:grid-cols-2 sm:p-8">
          <div className="space-y-2 sm:col-span-2">
            <label htmlFor="learning-goal" className="text-sm font-semibold text-slate-800">What do you want to learn?</label>
            <Input id="learning-goal" value={goal} onChange={(event) => setGoal(event.target.value)} placeholder="e.g. Build a full-stack app with React and Node.js" maxLength={180} required disabled={busy || loading} className="h-12 rounded-xl" />
          </div>
          <div className="space-y-2">
            <label htmlFor="learning-level" className="text-sm font-semibold text-slate-800">Your current level</label>
            <select id="learning-level" value={level} onChange={(event) => setLevel(event.target.value)} disabled={busy} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100">
              <option value="beginner">New to this</option>
              <option value="some experience">Know the basics</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label htmlFor="learning-weeks" className="text-sm font-semibold text-slate-800">Plan length</label>
              <select id="learning-weeks" value={weeks} onChange={(event) => setWeeks(event.target.value)} disabled={busy} className="h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100">
                {[2, 4, 6, 8, 10, 12].map((count) => <option value={count} key={count}>{count} weeks</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="learning-hours" className="text-sm font-semibold text-slate-800">Hours / week</label>
              <Input id="learning-hours" type="number" min={1} max={40} step={1} value={hoursPerWeek} onChange={(event) => setHoursPerWeek(event.target.value)} disabled={busy} className="h-12 rounded-xl" />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={!goal.trim() || busy || loading} className="h-12 w-full rounded-xl bg-violet-700 text-white hover:bg-violet-800 sm:w-auto sm:px-6">
              {busy ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Building your path…</> : <><Sparkles className="h-4 w-4" /> Build my learning path</>}
            </Button>
            {loading && <p className="mt-2 text-xs text-slate-500">Loading the marketplace catalog…</p>}
            {error && <p role="alert" className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
          </div>
        </form>
      </section>

      {plan && (
        <section aria-live="polite" className="mt-6 rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">Your roadmap</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{plan.title}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{plan.summary}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700"><Clock3 className="h-3.5 w-3.5" /> {weeks} weeks · {hoursPerWeek} hrs/week</span>
          </div>

          <ol className="mt-5 space-y-4">
            {plan.milestones.map((milestone, index) => {
              const resources = milestone.productIds.flatMap((id) => productById.has(id) ? [productById.get(id)!] : []);
              return (
                <li key={`${milestone.week}-${milestone.title}-${index}`} className="relative rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-sm font-bold text-violet-700">{String(index + 1).padStart(2, "0")}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-slate-900">{milestone.title}</h3>
                        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-500">Week {milestone.week}</span>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-700">{milestone.outcome}</p>
                      <p className="mt-2 text-sm leading-6 text-slate-600"><span className="font-semibold text-slate-800">Try it:</span> {milestone.practice}</p>
                      {resources.length > 0 ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {resources.map((product) => (
                            <button key={product._id ?? product.slug} type="button" onClick={() => onOpenProduct(product.slug)} className="inline-flex max-w-full items-center gap-2 rounded-xl border border-violet-100 bg-white px-3 py-2 text-left text-sm text-violet-800 transition hover:border-violet-300 hover:bg-violet-50">
                              <BookOpen className="h-4 w-4 shrink-0" /><span className="truncate font-medium">{product.title}</span><span className="shrink-0 text-xs text-slate-500">₹{product.price.toLocaleString("en-IN")}</span><ArrowRight className="h-3.5 w-3.5 shrink-0" />
                            </button>
                          ))}
                        </div>
                      ) : <p className="mt-3 text-xs text-slate-500">No direct catalog match for this stage yet.</p>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-5 text-xs leading-5 text-slate-400">AI-generated study guidance. Check each resource’s details and level before purchasing.</p>
        </section>
      )}
    </div>
  );
}
