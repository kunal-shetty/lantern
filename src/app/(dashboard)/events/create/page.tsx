"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin, Globe, Layers, Sparkles, Upload, ChevronLeft,
  ChevronRight, Clock, Users, IndianRupee, Check, Loader2,
  Calendar, Link as LinkIcon, AlertCircle
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn, generateSlug } from "@/lib/utils";
import type { EventType } from "@/types";

type Step = "basics" | "details" | "registration" | "review";
const STEPS: Step[] = ["basics", "details", "registration", "review"];

const STEP_LABELS: Record<Step, string> = {
  basics: "Basics",
  details: "Details",
  registration: "Registration",
  review: "Review & publish",
};

interface FormData {
  title: string;
  description: string;
  event_type: EventType;
  venue_name: string;
  venue_address: string;
  meeting_url: string;
  meeting_platform: "zoom" | "meet" | "teams" | "other";
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  ticket_price: string;
  capacity: string;
  approval_required: boolean;
  invite_only: boolean;
  organizer_name: string;
  organizer_contact: string;
  tags: string;
  poster_url: string;
}

const DEFAULT: FormData = {
  title: "", description: "", event_type: "offline",
  venue_name: "", venue_address: "",
  meeting_url: "", meeting_platform: "zoom",
  start_date: "", start_time: "10:00", end_date: "", end_time: "12:00",
  ticket_price: "0", capacity: "50",
  approval_required: false, invite_only: false,
  organizer_name: "", organizer_contact: "",
  tags: "", poster_url: "",
};

export default function CreateEventPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState<Step>("basics");
  const [form, setForm] = useState<FormData>(DEFAULT);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [error, setError] = useState("");

  const stepIndex = STEPS.indexOf(step);

  function update(key: keyof FormData, value: string | boolean) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function generateWithAI() {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_event", prompt: aiPrompt }),
      });
      const data = await res.json();
      if (data.title) setForm((p) => ({
        ...p,
        title: data.title ?? p.title,
        description: data.description ?? p.description,
        ticket_price: data.suggested_price?.toString() ?? p.ticket_price,
        capacity: data.suggested_capacity?.toString() ?? p.capacity,
        tags: Array.isArray(data.tags) ? data.tags.join(", ") : p.tags,
      }));
    } catch {}
    setAiLoading(false);
  }

  async function uploadPoster(file: File) {
    setUploadingPoster(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { data, error } = await supabase.storage
      .from("event-posters")
      .upload(path, file, { upsert: true });

    if (!error && data) {
      const { data: urlData } = supabase.storage.from("event-posters").getPublicUrl(path);
      update("poster_url", urlData.publicUrl);
    }
    setUploadingPoster(false);
  }

  async function handlePublish(asDraft = false) {
    setSaving(true);
    setError("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }

    const start = new Date(`${form.start_date}T${form.start_time}`);
    const end = new Date(`${form.end_date || form.start_date}T${form.end_time}`);

    const payload = {
      user_id: user.id,
      title: form.title,
      slug: generateSlug(form.title) + "-" + Date.now().toString(36),
      description: form.description || null,
      event_type: form.event_type,
      venue_name: form.venue_name || null,
      venue_address: form.venue_address || null,
      meeting_url: form.meeting_url || null,
      meeting_platform: form.meeting_url ? form.meeting_platform : null,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      ticket_price: parseFloat(form.ticket_price) || 0,
      capacity: parseInt(form.capacity) || 50,
      approval_required: form.approval_required,
      invite_only: form.invite_only,
      organizer_name: form.organizer_name || null,
      organizer_contact: form.organizer_contact || null,
      tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : null,
      poster_url: form.poster_url || null,
      status: asDraft ? "draft" : "published",
      published_at: asDraft ? null : new Date().toISOString(),
    };

    const { data, error } = await supabase.from("events").insert(payload).select().single();

    setSaving(false);
    if (error) {
      setError(error.message);
    } else {
      router.push(`/events/${data.id}`);
    }
  }

  const isOffline = form.event_type === "offline" || form.event_type === "hybrid";
  const isOnline = form.event_type === "online" || form.event_type === "hybrid";

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="font-display font-800 text-2xl sm:text-3xl text-white mb-1">Create event</h1>
        <p className="text-zinc-500 text-sm">Go from idea to live in under 5 minutes.</p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-1">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => i < stepIndex && setStep(s)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                s === step
                  ? "bg-flame-500 text-void-900"
                  : i < stepIndex
                  ? "text-emerald-400 bg-emerald-500/10 cursor-pointer hover:bg-emerald-500/20"
                  : "text-zinc-600 bg-void-800"
              )}
            >
              {i < stepIndex ? <Check className="w-3 h-3" /> : <span>{i + 1}</span>}
              {STEP_LABELS[s]}
            </button>
            {i < STEPS.length - 1 && (
              <div className={cn("w-6 h-px", i < stepIndex ? "bg-emerald-500/30" : "bg-white/5")} />
            )}
          </div>
        ))}
      </div>

      {/* ── STEP: BASICS ──────────────────────────────────────── */}
      {step === "basics" && (
        <div className="space-y-6">
          {/* AI generator */}
          <div className="glass-card p-5 border border-violet-500/20"
            style={{ background: "rgba(139,92,246,0.05)" }}>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <span className="text-sm font-medium text-violet-300">AI event generator</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-400">Beta</span>
            </div>
            <p className="text-xs text-zinc-500 mb-3">
              Describe your event in plain words and let AI fill in the details.
            </p>
            <div className="flex gap-2">
              <input
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="2-hour React workshop for college students in Mumbai"
                className="input-dark flex-1 text-sm"
                onKeyDown={(e) => e.key === "Enter" && generateWithAI()}
              />
              <button
                onClick={generateWithAI}
                disabled={aiLoading || !aiPrompt.trim()}
                className="btn-flame text-sm px-4 flex-shrink-0"
                style={{ background: "linear-gradient(135deg, #7c3aed, #a78bfa)" }}
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Event title *</label>
            <input
              value={form.title}
              onChange={(e) => update("title", e.target.value)}
              placeholder="React Workshop · Mumbai · August 2026"
              className="input-dark"
              maxLength={100}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="What will attendees learn? Who is it for? What should they bring?"
              rows={5}
              className="input-dark resize-none"
            />
          </div>

          {/* Event type */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-3">Event format *</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { type: "offline" as EventType, icon: MapPin, label: "In person", desc: "Venue required" },
                { type: "online" as EventType, icon: Globe, label: "Online", desc: "Meeting link" },
                { type: "hybrid" as EventType, icon: Layers, label: "Hybrid", desc: "Both" },
              ].map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => update("event_type", opt.type)}
                  className={cn(
                    "p-4 rounded-xl border text-left transition-all",
                    form.event_type === opt.type
                      ? "border-flame-500/60 bg-flame-500/10"
                      : "border-white/6 bg-void-800 hover:border-white/10"
                  )}
                >
                  <opt.icon className={cn("w-5 h-5 mb-2", form.event_type === opt.type ? "text-flame-500" : "text-zinc-500")} />
                  <div className={cn("text-sm font-medium", form.event_type === opt.type ? "text-white" : "text-zinc-300")}>
                    {opt.label}
                  </div>
                  <div className="text-xs text-zinc-600 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Poster upload */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Event poster</label>
            {form.poster_url ? (
              <div className="relative w-full h-40 rounded-xl overflow-hidden border border-white/10">
                <img src={form.poster_url} alt="" className="w-full h-full object-cover" />
                <button
                  onClick={() => update("poster_url", "")}
                  className="absolute top-2 right-2 w-7 h-7 bg-black/70 rounded-lg flex items-center justify-center text-white text-sm hover:bg-black"
                >×</button>
              </div>
            ) : (
              <label className="block w-full border-2 border-dashed border-white/10 rounded-xl p-8 text-center cursor-pointer hover:border-flame-500/40 transition-colors">
                {uploadingPoster ? (
                  <Loader2 className="w-6 h-6 text-flame-500 animate-spin mx-auto mb-2" />
                ) : (
                  <Upload className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
                )}
                <p className="text-sm text-zinc-500">Upload poster image</p>
                <p className="text-xs text-zinc-600 mt-1">PNG, JPG up to 5MB</p>
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={(e) => e.target.files?.[0] && uploadPoster(e.target.files[0])}
                />
              </label>
            )}
          </div>
        </div>
      )}

      {/* ── STEP: DETAILS ─────────────────────────────────────── */}
      {step === "details" && (
        <div className="space-y-6">
          {/* Date & time */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-3 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-flame-500" /> Date & time *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-500 mb-1 block">Start date</label>
                <input type="date" value={form.start_date} onChange={(e) => update("start_date", e.target.value)} className="input-dark text-sm" />
              </div>
              <div>
                <label className="text-xs text-zinc-500 mb-1 block">Start time</label>
                <input type="time" value={form.start_time} onChange={(e) => update("start_time", e.target.value)} className="input-dark text-sm" />
              </div>
              <div>
                <label className="text-xs text-zinc-500 mb-1 block">End date</label>
                <input type="date" value={form.end_date || form.start_date} onChange={(e) => update("end_date", e.target.value)} className="input-dark text-sm" />
              </div>
              <div>
                <label className="text-xs text-zinc-500 mb-1 block">End time</label>
                <input type="time" value={form.end_time} onChange={(e) => update("end_time", e.target.value)} className="input-dark text-sm" />
              </div>
            </div>
          </div>

          {/* Venue (offline/hybrid) */}
          {isOffline && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-zinc-300 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-flame-500" /> Venue *
              </label>
              <input value={form.venue_name} onChange={(e) => update("venue_name", e.target.value)}
                placeholder="Venue name e.g. The Garage, Koramangala" className="input-dark" />
              <input value={form.venue_address} onChange={(e) => update("venue_address", e.target.value)}
                placeholder="Full address with city and PIN" className="input-dark" />
            </div>
          )}

          {/* Meeting link (online/hybrid) */}
          {isOnline && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-zinc-300 flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-flame-500" /> Meeting link *
              </label>
              <div className="grid grid-cols-3 gap-2 mb-2">
                {(["zoom", "meet", "teams", "other"] as const).map((p) => (
                  <button key={p} onClick={() => update("meeting_platform", p)}
                    className={cn("py-2 rounded-lg text-xs font-medium border transition-all capitalize",
                      form.meeting_platform === p
                        ? "border-flame-500/60 bg-flame-500/10 text-flame-400"
                        : "border-white/6 text-zinc-500 hover:border-white/10"
                    )}>
                    {p === "meet" ? "Google Meet" : p}
                  </button>
                ))}
              </div>
              <input value={form.meeting_url} onChange={(e) => update("meeting_url", e.target.value)}
                placeholder="https://zoom.us/j/..." className="input-dark" />
              <p className="text-xs text-zinc-600">
                Meeting link is hidden from attendees until payment/approval is confirmed.
              </p>
            </div>
          )}

          {/* Capacity & price */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-flame-500" /> Capacity *
              </label>
              <input type="number" min="1" value={form.capacity}
                onChange={(e) => update("capacity", e.target.value)} className="input-dark" />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                <IndianRupee className="w-4 h-4 text-flame-500" /> Ticket price (₹)
              </label>
              <input type="number" min="0" value={form.ticket_price}
                onChange={(e) => update("ticket_price", e.target.value)}
                placeholder="0 for free" className="input-dark" />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">Tags</label>
            <input value={form.tags} onChange={(e) => update("tags", e.target.value)}
              placeholder="React, Workshop, Beginner, Mumbai" className="input-dark" />
            <p className="text-xs text-zinc-600 mt-1">Comma-separated</p>
          </div>
        </div>
      )}

      {/* ── STEP: REGISTRATION ────────────────────────────────── */}
      {step === "registration" && (
        <div className="space-y-5">
          <p className="text-zinc-400 text-sm">Choose how attendees join your event.</p>

          {[
            {
              key: "open",
              title: "Open registration",
              desc: "Anyone can register and pay instantly. Best for general events and webinars.",
              active: !form.approval_required && !form.invite_only,
            },
            {
              key: "approval",
              title: "Approval required",
              desc: "Attendees apply first. You review and approve. Payment link sent on approval. Perfect for curated workshops.",
              active: form.approval_required,
            },
            {
              key: "invite",
              title: "Invite only",
              desc: "Only pre-invited email addresses can register. Ideal for private cohorts.",
              active: form.invite_only,
            },
          ].map((opt) => (
            <button
              key={opt.key}
              onClick={() => {
                setForm((p) => ({
                  ...p,
                  approval_required: opt.key === "approval",
                  invite_only: opt.key === "invite",
                }));
              }}
              className={cn(
                "w-full text-left p-5 rounded-xl border transition-all",
                opt.active
                  ? "border-flame-500/60 bg-flame-500/8"
                  : "border-white/6 bg-void-800 hover:border-white/12"
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex-shrink-0 mt-0.5 flex items-center justify-center transition-all",
                  opt.active ? "border-flame-500 bg-flame-500" : "border-zinc-600"
                )}>
                  {opt.active && <Check className="w-3 h-3 text-void-900" />}
                </div>
                <div>
                  <div className={cn("font-medium text-sm mb-1", opt.active ? "text-white" : "text-zinc-300")}>
                    {opt.title}
                  </div>
                  <div className="text-xs text-zinc-500 leading-relaxed">{opt.desc}</div>
                </div>
              </div>
            </button>
          ))}

          {/* Organizer info */}
          <div className="glass-card p-5 mt-6 space-y-4">
            <h3 className="text-sm font-medium text-zinc-300">Organizer details (optional)</h3>
            <input value={form.organizer_name} onChange={(e) => update("organizer_name", e.target.value)}
              placeholder="Organizer name or org" className="input-dark text-sm" />
            <input value={form.organizer_contact} onChange={(e) => update("organizer_contact", e.target.value)}
              placeholder="Contact email or phone" className="input-dark text-sm" />
          </div>
        </div>
      )}

      {/* ── STEP: REVIEW ──────────────────────────────────────── */}
      {step === "review" && (
        <div className="space-y-5">
          <div className="glass-card p-5 space-y-4">
            <h3 className="font-display font-700 text-white text-lg">{form.title || "Untitled event"}</h3>

            {[
              ["Format", form.event_type === "offline" ? "In Person" : form.event_type === "online" ? "Online" : "Hybrid"],
              ["Start", form.start_date ? `${form.start_date} at ${form.start_time}` : "—"],
              ["End", (form.end_date || form.start_date) ? `${form.end_date || form.start_date} at ${form.end_time}` : "—"],
              form.venue_name && ["Venue", `${form.venue_name}, ${form.venue_address}`],
              form.meeting_url && ["Meeting", form.meeting_url],
              ["Ticket price", parseFloat(form.ticket_price) > 0 ? `₹${form.ticket_price}` : "Free"],
              ["Capacity", form.capacity],
              ["Registration", form.approval_required ? "Approval required" : form.invite_only ? "Invite only" : "Open"],
            ].filter(Boolean).map(([label, value]) => (
              <div key={label as string} className="flex justify-between text-sm py-2 border-b border-white/5 last:border-0">
                <span className="text-zinc-500">{label as string}</span>
                <span className="text-zinc-200 text-right max-w-[60%] truncate">{value as string}</span>
              </div>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={() => handlePublish(true)} disabled={saving}
              className="flex-1 py-3 rounded-xl border border-white/10 text-zinc-300 hover:text-white text-sm font-medium transition-colors">
              Save as draft
            </button>
            <button onClick={() => handlePublish(false)} disabled={saving || !form.title || !form.start_date}
              className="flex-1 btn-flame py-3">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Publish now"}
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex justify-between pt-8 mt-8 border-t border-white/5">
        <button
          onClick={() => setStep(STEPS[stepIndex - 1])}
          disabled={stepIndex === 0}
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all",
            stepIndex === 0
              ? "opacity-0 pointer-events-none"
              : "border-white/10 text-zinc-300 hover:text-white hover:border-white/20"
          )}
        >
          <ChevronLeft className="w-4 h-4" /> Back
        </button>

        {step !== "review" && (
          <button
            onClick={() => setStep(STEPS[stepIndex + 1])}
            disabled={step === "basics" && !form.title}
            className="btn-flame px-6"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
