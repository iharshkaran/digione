import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "@/utils/axios";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function AuthActionPage({ mode }: { mode: "verify" | "reset" }) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [message, setMessage] = useState(mode === "verify" ? "Verifying your email…" : "Choose a new password.");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "verify") return;
    if (!token) { setMessage("Verification link is missing or invalid."); return; }
    api.post("/api/auth/verify-email", { token })
      .then(({ data }) => setMessage(data.message))
      .catch((error) => setMessage(error?.response?.data?.message ?? "Could not verify email."));
  }, [mode, token]);

  const submitReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/api/auth/reset-password", { token, password });
      setMessage(data.message);
    } catch (error: any) {
      setMessage(error?.response?.data?.message ?? "Could not reset password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <section className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">{mode === "verify" ? "Email verification" : "Reset password"}</h1>
        <p className="mt-3 text-sm text-slate-600">{message}</p>
        {mode === "reset" && token && (
          <form onSubmit={submitReset} className="mt-6 space-y-3 text-left">
            <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)" required />
            <Button className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={busy}>{busy ? "Updating…" : "Update password"}</Button>
          </form>
        )}
        <Link className="mt-6 inline-block text-sm font-medium text-indigo-600 hover:underline" to="/">Return to SelloraAI</Link>
      </section>
    </main>
  );
}
