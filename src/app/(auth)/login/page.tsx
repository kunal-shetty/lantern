"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Flame, ArrowLeft, Mail, Lock, Loader2 } from "lucide-react";
import { auth } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/dashboard";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError("");

    try {
      if (mode === "signup") {
        await auth.signUp(email.trim().toLowerCase(), password, name.trim() || undefined);
      } else {
        await auth.signIn(email.trim().toLowerCase(), password);
      }
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-void-900 flex items-center justify-center px-4">
      <div className="fixed inset-0 pointer-events-none"
        style={{ background: "radial-gradient(ellipse at 50% 40%, rgba(255,107,43,0.06) 0%, transparent 60%)" }} />

      <div className="relative w-full max-w-md">
        <Link href="/" className="inline-flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-sm mb-8">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <div className="glass-card p-8">
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-flame-gradient flex items-center justify-center shadow-flame">
              <Flame className="w-5 h-5 text-void-900" />
            </div>
            <span className="font-display font-800 text-xl text-white">Lantern</span>
          </div>

          <h1 className="font-display font-800 text-2xl text-white mb-1">
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-zinc-400 text-sm mb-8">
            {mode === "signin"
              ? "Sign in to manage your events."
              : "Start hosting events in under 60 seconds."}
          </p>

          <form onSubmit={submit} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label className="block text-sm text-zinc-300 mb-1.5 font-medium">Name</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="input-dark pl-10"
                  />
                </div>
              </div>
            )}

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

            <div>
              <label className="block text-sm text-zinc-300 mb-1.5 font-medium">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                  required
                  minLength={8}
                  className="input-dark pl-10"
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
                mode === "signin" ? "Sign in" : "Create account"
              )}
            </button>
          </form>

          <button
            onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}
            className="w-full text-center text-zinc-500 hover:text-zinc-300 text-sm mt-6 transition-colors"
          >
            {mode === "signin"
              ? "No account? Create one →"
              : "Already have an account? Sign in →"}
          </button>

          <p className="text-center text-zinc-600 text-xs mt-6">
            By signing in, you agree to our{" "}
            <Link href="/terms" className="text-zinc-400 hover:text-white">Terms</Link>
            {" "}and{" "}
            <Link href="/privacy" className="text-zinc-400 hover:text-white">Privacy Policy</Link>.
          </p>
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
