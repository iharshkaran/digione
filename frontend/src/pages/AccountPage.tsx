import { ArrowRight, BookOpen, CalendarDays, CircleUserRound, LockKeyhole, Settings2, ShoppingBag, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "@/redux/store";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "U";
}

function memberSince(date?: string) {
  if (!date) return "Member";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "Member";
  return `Member since ${new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(parsedDate)}`;
}

const accountLinks = [
  { to: "/account/profile", title: "Profile details", description: "View and update your personal information.", icon: CircleUserRound },
  { to: "/account/security", title: "Security", description: "Manage how you sign in to SelloraAI.", icon: LockKeyhole },
  { to: "/account/settings", title: "Preferences", description: "Choose your account preferences.", icon: Settings2 },
  { to: "/account/orders", title: "Orders", description: "View your purchase history and order details.", icon: ShoppingBag },
  { to: "/account/library", title: "Product library", description: "Get back to digital products you purchased.", icon: BookOpen },
];

export default function AccountPage() {
  const user = useSelector((state: RootState) => state.user.user);
  if (!user) return null; // The route guard redirects signed-out visitors.

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
                {initials(user.name)}
              </div>
              <div>
                <p className="text-sm font-medium text-indigo-600">Your SelloraAI account</p>
                <h1 className="mt-1 text-2xl font-bold">Welcome, {user.name}</h1>
                <p className="mt-1 text-sm text-slate-500">{user.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/products" className="inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm font-medium transition hover:bg-slate-50">Explore products</Link>
              {user.role === "partner" ? <Link to="/seller" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700"><Store className="h-4 w-4" /> Seller dashboard</Link> : user.role === "buyer" ? <Link to="/seller/onboarding" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 text-sm font-medium text-white transition hover:bg-indigo-700"><Store className="h-4 w-4" /> Start selling</Link> : null}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-5 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4" />{memberSince(user.createdAt)}</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-600">{user.role} account</span>
            {user.isActive === false && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">Account deactivated</span>}
          </div>
        </div>

        <div className="mt-8 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Account</p>
            <h2 className="mt-1 text-xl font-bold">Manage your account</h2>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accountLinks.map(({ to, title, description, icon: Icon }) => (
            <Link key={to} to={to} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-200 hover:shadow-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon className="h-5 w-5" /></span>
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
              </div>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
            </Link>
          ))}

          {user.role === "partner" && user.partnerProfile?.slug && (
            <Link to={`/creators/${user.partnerProfile.slug}`} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-200 hover:shadow-sm">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Store className="h-5 w-5" /></span>
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-indigo-600" />
              </div>
              <h3 className="mt-4 font-semibold">Public creator page</h3>
              <p className="mt-1 text-sm leading-5 text-slate-500">Preview the profile and published products customers can see.</p>
            </Link>
          )}
        </div>

        <aside className="mt-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 sm:p-6">
          <h2 className="font-semibold">Need help with a purchase?</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Keep your checkout email and payment receipt available when contacting support.</p>
          <Link to="/help" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline">Visit help center <ArrowRight className="h-4 w-4" /></Link>
        </aside>
      </section>
    </main>
  );
}
