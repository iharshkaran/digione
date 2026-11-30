import { ArrowLeft, ArrowUpRight, Banknote, Globe2, LockKeyhole, Store, UserRound, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import type { RootState } from "@/redux/store";

function maskUpi(upiId?: string) {
  if (!upiId) return "Not set";
  const [name, provider] = upiId.split("@");
  if (!name || !provider) return "••••••••";
  return `${name.slice(0, 1)}•••@${provider}`;
}

export default function SellerSettingsPage() {
  const partner = useSelector((state: RootState) => state.partner.partner);
  if (!partner) return null;

  const payment = partner.paymentDetails;
  const hasPayoutDetails = payment?.method === "upi"
    ? Boolean(payment.upiId)
    : Boolean(payment?.accountNumber);
  const payoutLabel = payment?.method === "upi"
    ? `UPI · ${maskUpi(payment.upiId)}`
    : payment?.method === "bank" && payment.accountNumber
      ? `Bank account · ending in ${payment.accountNumber.slice(-4)}`
      : "No payout details set";
  const slug = partner.partnerProfile?.slug;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/seller" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Seller dashboard
        </Link>
        <div className="mt-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Seller account</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-2 text-sm text-slate-500">Manage your public store, payout details, and account access.</p>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Store className="h-5 w-5" /></span>
                <div><h2 className="font-semibold">Public store</h2><p className="mt-1 text-sm text-slate-500">How customers see your creator profile.</p></div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${slug ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                {slug ? "Set up" : "Needs setup"}
              </span>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-sm font-medium">{partner.name}</p>
              <p className="mt-1 break-all text-sm text-slate-500">{slug ? `/creators/${slug}` : "Choose a public profile URL"}</p>
              <p className="mt-3 line-clamp-2 text-sm text-slate-500">{partner.partnerProfile?.bio || "Add a short introduction to help customers learn about you."}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to="/seller/profile" className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Edit seller profile <ArrowUpRight className="h-4 w-4" /></Link>
              {slug && <Link to={`/creators/${slug}`} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"><Globe2 className="h-4 w-4" /> View public store</Link>}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Wallet className="h-5 w-5" /></span>
              <div><h2 className="font-semibold">Payout details</h2><p className="mt-1 text-sm text-slate-500">Your payout destination is hidden for your privacy.</p></div>
            </div>
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-slate-100 p-4">
              <Banknote className="h-5 w-5 shrink-0 text-slate-500" />
              <div className="min-w-0"><p className="text-sm font-medium">{hasPayoutDetails ? payoutLabel : "No payout details set"}</p><p className="mt-1 text-xs text-slate-500">{hasPayoutDetails ? "Only a masked summary is shown here." : "Add payout details to your seller profile."}</p></div>
            </div>
            <Link to="/seller/profile" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Update payout details <ArrowUpRight className="h-4 w-4" /></Link>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><LockKeyhole className="h-5 w-5" /></span>
            <div><h2 className="font-semibold">Account access</h2><p className="mt-1 text-sm text-slate-500">Review your sign-in and personal account information.</p></div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Link to="/account/profile" className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-indigo-200 hover:bg-indigo-50/40">
              <span className="flex items-center gap-3"><UserRound className="h-5 w-5 text-slate-500" /><span><span className="block text-sm font-medium">Personal profile</span><span className="mt-1 block text-xs text-slate-500">Name and email</span></span></span><ArrowUpRight className="h-4 w-4 text-slate-400" />
            </Link>
            <Link to="/account/security" className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-indigo-200 hover:bg-indigo-50/40">
              <span className="flex items-center gap-3"><LockKeyhole className="h-5 w-5 text-slate-500" /><span><span className="block text-sm font-medium">Security</span><span className="mt-1 block text-xs text-slate-500">Password and sign-in settings</span></span></span><ArrowUpRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-500">Account deactivation and deletion controls are available in your seller profile.</p>
        </section>
      </section>
    </main>
  );
}
