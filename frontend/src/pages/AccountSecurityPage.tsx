import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { signOut as signOutFirebase } from "firebase/auth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AppDispatch, RootState } from "@/redux/store";
import { clearPartner } from "@/redux/partnerSlice";
import { logoutUser } from "@/redux/userSlice";
import api from "@/utils/axios";
import { auth } from "@/utils/firebase";

export default function AccountSecurityPage() {
  const user = useSelector((state: RootState) => state.user.user);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [sendingReset, setSendingReset] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

  if (!user) return null; // The route guard redirects signed-out visitors.

  const sendPasswordReset = async () => {
    try {
      setSendingReset(true);
      const { data } = await api.post("/api/auth/forgot-password", { email: user.email });
      if (!data.success) throw new Error(data.message ?? "Could not request a password reset.");
      setResetRequested(true);
      toast.success("Password reset email requested");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? error?.message ?? "Could not send the reset email.");
    } finally {
      setSendingReset(false);
    }
  };

  const signOut = async () => {
    try {
      setSigningOut(true);
      const { data } = await api.get("/api/auth/logout");
      if (!data.success) throw new Error("Could not sign out.");
      await signOutFirebase(auth);
      dispatch(logoutUser());
      dispatch(clearPartner());
      setConfirmSignOutOpen(false);
      toast.success("Signed out");
      navigate("/", { replace: true });
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? error?.message ?? "Could not sign out.");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <Link to="/account" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Account overview
        </Link>
        <div className="mt-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Account protection</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Security</h1>
          <p className="mt-2 text-sm text-slate-500">Manage password recovery and your current sign-in session.</p>
        </div>

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><KeyRound className="h-5 w-5" /></span>
            <div><h2 className="font-semibold">Password recovery</h2><p className="mt-1 text-sm text-slate-500">Send a one-time password reset link to your account email.</p></div>
          </div>

          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 shrink-0 text-slate-400" />
              <div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Account email</p><p className="mt-1 break-all text-sm font-medium">{user.email}</p></div>
            </div>
            <Button onClick={sendPasswordReset} disabled={sendingReset} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
              {resetRequested ? <CheckCircle2 className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
              {sendingReset ? "Sending…" : resetRequested ? "Send again" : "Send reset link"}
            </Button>
          </div>
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
            If this email has password sign-in enabled, Brevo will send a reset link that expires after 30 minutes. Google-only accounts can continue signing in with Google.
          </p>
        </section>

        <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><ShieldCheck className="h-5 w-5" /></span>
            <div className="flex-1">
              <h2 className="font-semibold">Current session</h2>
              <p className="mt-1 text-sm text-slate-500">You are signed in to SelloraAI as {user.email}.</p>
              <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-sm font-medium"><span className="h-2 w-2 rounded-full bg-emerald-500" /> This browser session is active</div>
                <Button variant="outline" onClick={() => setConfirmSignOutOpen(true)} disabled={signingOut} className="gap-2">
                  <LockKeyhole className="h-4 w-4" /> {signingOut ? "Signing out…" : "Sign out"}
                </Button>
              </div>
            </div>
          </div>
        </section>
      </section>
      <Dialog open={confirmSignOutOpen} onOpenChange={(open) => !signingOut && setConfirmSignOutOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign out of SelloraAI?</DialogTitle>
            <DialogDescription>You can sign back in any time with your account.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmSignOutOpen(false)} disabled={signingOut}>Cancel</Button>
            <Button type="button" onClick={() => void signOut()} disabled={signingOut} className="bg-red-600 text-white hover:bg-red-700">
              {signingOut ? "Signing out…" : "Sign out"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
