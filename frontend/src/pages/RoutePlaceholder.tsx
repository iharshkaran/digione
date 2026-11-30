import { Link } from "react-router-dom";

export default function RoutePlaceholder({ title, description }: { title: string; description: string }) {
  return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4"><section className="w-full max-w-lg rounded-2xl border bg-white p-8 text-center shadow-sm"><p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">SelloraAI</p><h1 className="mt-3 text-2xl font-semibold">{title}</h1><p className="mt-3 text-sm leading-6 text-slate-500">{description}</p><Link className="mt-6 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white" to="/">Go to home</Link></section></main>;
}
