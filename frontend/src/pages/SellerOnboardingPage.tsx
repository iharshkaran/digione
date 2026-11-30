import { useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Store } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setPartner } from "@/redux/partnerSlice";
import { setUser } from "@/redux/userSlice";
import type { AppDispatch, RootState } from "@/redux/store";
import type { IUser } from "@/App";
import api from "@/utils/axios";

export default function SellerOnboardingPage() {
  const user = useSelector((state: RootState) => state.user.user);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const startSelling = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (user.role === "partner") {
      navigate("/seller/profile");
      return;
    }
    try {
      setSaving(true);
      const { data } = await api.post("/api/auth/become-seller");
      if (!data.success || !data.user) throw new Error(data.message ?? "Could not enable seller tools.");
      const seller: IUser = data.user;
      dispatch(setUser(seller));
      dispatch(setPartner(seller));
      toast.success("Seller workspace is ready. Complete your profile to publish.");
      navigate("/seller/profile");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? error?.message ?? "Could not start seller onboarding.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-16">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600"><ArrowLeft className="h-4 w-4" /> Your account</Link>
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Store className="h-7 w-7" /></span>
          <p className="mt-6 text-sm font-semibold uppercase tracking-wider text-indigo-600">For creators</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Start selling on SelloraAI</h1>
          <p className="mt-3 max-w-2xl leading-7 text-slate-600">Your buyer account stays yours. Turn on seller tools only when you are ready to set up a creator profile and offer digital products.</p>
          <div className="mt-7 space-y-4 rounded-2xl bg-slate-50 p-5">
            <div className="flex gap-3"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p className="text-sm leading-6 text-slate-700"><span className="font-semibold">Keep buying with this account.</span> Purchases and seller tools use the same email.</p></div>
            <div className="flex gap-3"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p className="text-sm leading-6 text-slate-700"><span className="font-semibold">Set up before publishing.</span> Add your public profile and payout details in your seller profile.</p></div>
            <div className="flex gap-3"><BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><p className="text-sm leading-6 text-slate-700"><span className="font-semibold">Manage products and sales.</span> Draft, publish, and track digital products in the seller dashboard.</p></div>
          </div>
          <Button onClick={startSelling} disabled={saving} className="mt-7 h-11 gap-2 bg-indigo-600 px-5 hover:bg-indigo-700">{saving ? "Setting up…" : "Enable seller tools"}<ArrowRight className="h-4 w-4" /></Button>
        </div>
      </section>
    </main>
  );
}
