"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Flame, ArrowLeft, Mail, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";

  const [step, setStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const supabase = createClient();

  async function sendOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });

    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      setStep("otp");
    }
  }

  async function verifyOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!otp.trim()) return;
    setLoading(true);
    setError("");

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: otp.trim(),
      type: "email",
    });

    setLoading(false);
    if (error) {
      setError(error.message);
    } else {
      router.push(next);
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-void-900 flex items-center justify-center px-4">
      {/* Background glow */}
      <div className="fixed inset-0 pointer-events-none"
        style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(255,107,43,0.06) 0%, transparent 60%)" }} />

      <div className="relative w-full max-w-md">
        {/* Back */}
        <Link href="/" className="inline-flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-sm mb-8">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        {/* Card */}
        <div className="glass-card p-8">
          {/* Logo */}
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-flame-gradient flex items-center justify-center shadow-flame">
              <Flame className="w-5 h-5 text-void-900" />
            </div>
            <span className="font-display font-800 text-xl text-white">Lantern</span>
          </div>

          {step === "email" ? (
            <>
              <h1 className="font-display font-800 text-2xl text-white mb-1">Welcome back</h1>
              <p className="text-zinc-400 text-sm mb-8">
                Enter your email to receive a sign-in code.
              </p>

              <form onSubmit={sendOTP} className="space-y-4">
                <div>
                  <label className="block text-sm text-zinc-300 mb-1.5 font-medium">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      className="input-dark pl-10"
                      autoFocus
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button type="submit" disabled={loading} className="btn-flame w-full py-3">
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Send code"
                  )}
                </button>
              </form>

              <p className="text-center text-zinc-600 text-xs mt-6">
                By signing in, you agree to our{" "}
                <Link href="/terms" className="text-zinc-400 hover:text-white">Terms</Link>
                {" "}and{" "}
                <Link href="/privacy" className="text-zinc-400 hover:text-white">Privacy Policy</Link>.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 mb-6 p-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                <p className="text-sm text-zinc-300">
                  Code sent to <span className="text-white font-medium">{email}</span>
                </p>
              </div>

              <h1 className="font-display font-800 text-2xl text-white mb-1">Check your email</h1>
              <p className="text-zinc-400 text-sm mb-8">
                Enter the 6-digit code we sent you.
              </p>

              <form onSubmit={verifyOTP} className="space-y-4">
                <div>
                  <label className="block text-sm text-zinc-300 mb-1.5 font-medium">Sign-in code</label>
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    required
                    maxLength={6}
                    className="input-dark text-center text-2xl font-display font-bold tracking-widest"
                    autoFocus
                    inputMode="numeric"
                  />
                </div>

                {error && (
                  <p className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button type="submit" disabled={loading || otp.length < 6} className="btn-flame w-full py-3">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign in"}
                </button>

                <button
                  type="button"
                  onClick={() => { setStep("email"); setOtp(""); setError(""); }}
                  className="w-full text-center text-zinc-500 hover:text-zinc-300 text-sm transition-colors"
                >
                  ← Use a different email
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
