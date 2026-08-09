"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, User, CreditCard, Bell, Shield, Check } from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types";

const PLAN_CONFIG = [
  { id: "lite", name: "Lite", price: "Free", color: "zinc", description: "1 event · 25 attendees" },
  { id: "pro", name: "Pro", price: "₹299/mo", color: "flame", description: "Unlimited events · 100 attendees" },
  { id: "quantum", name: "Quantum", price: "₹999/mo", color: "violet", description: "Unlimited everything · AI tools" },
  { id: "apex", name: "Apex", price: "₹2299/mo", color: "amber", description: "Custom branding · Priority support" },
];

export default function SettingsPage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"profile" | "plan" | "notifications">("profile");

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase.from("profiles").select("*").eq("id", user.id).single().then(({ data }) => {
        setProfile(data);
        setName(data?.name ?? "");
        setPhone(data?.phone ?? "");
        setBio(data?.bio ?? "");
      });
    });
  }, []);

  async function saveProfile() {
    if (!profile) return;
    setSaving(true);
    await supabase.from("profiles").update({ name, phone, bio }).eq("id", profile.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display font-800 text-2xl sm:text-3xl text-white">Settings</h1>
        <p className="text-zinc-500 text-sm mt-1">Manage your profile and account</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl bg-void-800 border border-white/5 w-fit">
        {(["profile", "plan", "notifications"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all",
              tab === t ? "bg-flame-500 text-void-900" : "text-zinc-400 hover:text-white"
            )}>
            {t}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {tab === "profile" && (
        <div className="glass-card p-6 space-y-5">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-flame-gradient flex items-center justify-center text-void-900 font-display font-800 text-xl">
              {name?.slice(0, 2).toUpperCase() || "??"}
            </div>
            <div>
              <div className="text-white font-medium">{profile?.email}</div>
              <div className="text-xs text-zinc-500 mt-0.5 capitalize">{profile?.plan} plan</div>
            </div>
          </div>

          <div className="border-t border-white/5 pt-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Display name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="input-dark" placeholder="Your name" />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-dark" placeholder="+91 98765 43210" type="tel" />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} className="input-dark resize-none" rows={3}
                placeholder="Tell attendees about yourself..." />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button onClick={saveProfile} disabled={saving}
              className={cn("btn-flame px-6", saved && "opacity-80")}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <><Check className="w-4 h-4" /> Saved</> : <><Save className="w-4 h-4" /> Save changes</>}
            </button>
            <button onClick={signOut} className="px-4 py-2.5 rounded-xl border border-red-500/25 text-red-400 text-sm hover:bg-red-500/5 transition-colors">
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Plan tab */}
      {tab === "plan" && (
        <div className="space-y-4">
          <p className="text-zinc-400 text-sm">
            You're on the <span className="text-white font-medium capitalize">{profile?.plan}</span> plan.
            Upgrade to unlock more features.
          </p>
          <div className="grid sm:grid-cols-2 gap-4">
            {PLAN_CONFIG.map((plan) => {
              const isCurrent = profile?.plan === plan.id;
              return (
                <div key={plan.id}
                  className={cn(
                    "rounded-2xl p-5 border transition-all",
                    isCurrent
                      ? "border-flame-500/40 bg-flame-500/5"
                      : "border-white/6 bg-void-800"
                  )}>
                  <div className="flex justify-between items-start mb-3">
                    <span className="font-display font-700 text-white">{plan.name}</span>
                    {isCurrent && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-flame-500/15 text-flame-500 font-medium">
                        Current
                      </span>
                    )}
                  </div>
                  <div className="text-xl font-display font-800 text-white mb-1">{plan.price}</div>
                  <div className="text-xs text-zinc-500 mb-4">{plan.description}</div>
                  {!isCurrent && (
                    <button className="w-full py-2 rounded-xl text-sm font-medium border border-white/10 text-zinc-300 hover:text-white hover:border-white/20 transition-colors">
                      {plan.id === "lite" ? "Downgrade" : "Upgrade"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-zinc-600">
            Paid plans billed monthly. Cancel anytime. Payment via Razorpay.
          </p>
        </div>
      )}

      {/* Notifications tab */}
      {tab === "notifications" && (
        <div className="glass-card p-6 space-y-5">
          <h3 className="font-display font-700 text-white text-sm">Email notifications</h3>
          {[
            { label: "New application received", desc: "When someone applies to your event" },
            { label: "Payment received", desc: "When an attendee completes payment" },
            { label: "Check-in alert", desc: "When an attendee checks in" },
            { label: "Daily digest", desc: "Summary of event activity every morning" },
          ].map((n) => (
            <div key={n.label} className="flex items-start justify-between gap-4 py-2 border-b border-white/5 last:border-0">
              <div>
                <div className="text-sm text-zinc-200 font-medium">{n.label}</div>
                <div className="text-xs text-zinc-500 mt-0.5">{n.desc}</div>
              </div>
              <div className="w-10 h-5 rounded-full bg-flame-500/30 border border-flame-500/40 relative cursor-pointer flex-shrink-0 mt-0.5">
                <div className="absolute right-0.5 top-0.5 w-4 h-4 rounded-full bg-flame-500" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
