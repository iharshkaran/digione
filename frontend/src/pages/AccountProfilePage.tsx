import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, CircleUserRound, ExternalLink, Save, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AppDispatch, RootState } from "@/redux/store";
import { setPartner } from "@/redux/partnerSlice";
import { setUser } from "@/redux/userSlice";
import api from "@/utils/axios";
import type { IUser } from "@/App";

function displayDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(date);
}

export default function AccountProfilePage() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.user.user);
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => setName(user?.name ?? ""), [user?.name]);

  if (!user) return null; // The route guard redirects signed-out visitors.

  const isDirty = name.trim() !== user.name;
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      toast.error("Name must be between 2 and 80 characters.");
      return;
    }
    if (!isDirty) return;

    try {
      setSaving(true);
      const { data } = await api.patch("/api/auth/update-partner", { name: trimmedName });
      if (!data.success || !data.user) throw new Error(data.message ?? "Profile update failed.");
      const updatedUser: IUser = data.user;
      dispatch(setUser(updatedUser));
      if (updatedUser.role === "partner") dispatch(setPartner(updatedUser));
      toast.success("Profile updated");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? error?.message ?? "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  };

  const creatorUrl = user.partnerProfile?.slug ? `/creators/${user.partnerProfile.slug}` : undefined;

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Account overview
        </Link>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Personal details</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Profile</h1>
            <p className="mt-2 text-sm text-slate-500">Review and update the information on your SelloraAI account.</p>
          </div>
          {creatorUrl && (
            <Link to={creatorUrl} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium transition hover:bg-slate-50"><ExternalLink className="h-4 w-4" /> Public creator page</Link>
          )}
        </div>

        <form onSubmit={handleSave} className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><CircleUserRound className="h-5 w-5" /></span>
            <div><h2 className="font-semibold">Personal information</h2><p className="text-sm text-slate-500">Your name appears on your account.</p></div>
          </div>

          <div className="mt-6 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="account-profile-name">Full name</Label>
              <Input id="account-profile-name" value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-profile-email">Email address</Label>
              <Input id="account-profile-email" type="email" value={user.email} readOnly className="bg-slate-50 text-slate-500" />
              <p className="text-xs text-slate-500">This email is used for sign-in and purchase updates.</p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
            <span className="text-xs text-slate-500">{isDirty ? "You have unsaved changes." : "Your profile is up to date."}</span>
            <Button type="submit" disabled={!isDirty || saving} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
              <Save className="h-4 w-4" /> {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Account type</p>
            <p className="mt-2 font-semibold capitalize">{user.role}</p>
            <p className="mt-1 text-sm text-slate-500">Your SelloraAI account role.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500"><CalendarDays className="h-4 w-4" /> Joined</p>
            <p className="mt-2 font-semibold">{displayDate(user.createdAt)}</p>
            <p className="mt-1 text-sm text-slate-500">Account creation date.</p>
          </div>
        </div>

        {user.role === "partner" && (
          <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Store className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
              <div><h2 className="font-semibold">Creator profile and payout details</h2><p className="mt-1 text-sm text-slate-600">Edit your public bio, social links, and seller payment details from the seller profile.</p></div>
            </div>
            <Link to="/seller/profile" className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium transition hover:bg-slate-50">Edit seller profile</Link>
          </div>
        )}
      </section>
    </main>
  );
}
