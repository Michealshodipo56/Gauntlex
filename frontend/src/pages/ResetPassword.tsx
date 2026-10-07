import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Lock } from "lucide-react";
import { Logo } from "../components/landing/Logo";
import { authClient, authResultData } from "../lib/auth";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const token = searchParams.get("token") || "";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!token) return setError("This password reset link is invalid or incomplete.");
    if (password.length < 8) return setError("Use at least 8 characters for your new password.");
    if (password !== confirmPassword) return setError("The passwords do not match.");
    setSubmitting(true);
    try {
      authResultData(await authClient.resetPassword({ newPassword: password, token }));
      navigate("/sign-in", { replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "This reset link could not be used. Request a new one.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-5 py-12 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#101522] p-7 shadow-2xl sm:p-9">
        <Link to="/" className="inline-flex"><Logo dark /></Link>
        <div className="mt-8 grid h-12 w-12 place-items-center rounded-2xl bg-[#6A30FF]/20 text-[#BDFB47]"><Lock size={21}/></div>
        <h1 className="mt-5 text-3xl font-black">Choose a new password</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">Your new password will be used for future Gauntlex sign-ins.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <input type="password" autoComplete="new-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="New password" className="w-full rounded-xl border border-slate-700 bg-[#151722] px-4 py-3.5 text-sm outline-none focus:border-[#BDFB47]"/>
          <input type="password" autoComplete="new-password" required value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} placeholder="Confirm new password" className="w-full rounded-xl border border-slate-700 bg-[#151722] px-4 py-3.5 text-sm outline-none focus:border-[#BDFB47]"/>
          {error && <p className="text-center text-xs text-red-400">{error}</p>}
          <button disabled={submitting} className="w-full rounded-xl bg-[#BDFB47] py-3.5 text-sm font-extrabold text-[#11121B] disabled:opacity-60">{submitting ? "Updating…" : "Update password"}</button>
        </form>
        <Link to="/sign-in" className="mt-5 block text-center text-xs font-semibold text-slate-400 hover:text-white">Back to sign in</Link>
      </section>
    </main>
  );
}
