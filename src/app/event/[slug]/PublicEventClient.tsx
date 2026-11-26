"use client";

import { useState } from "react";
import Link from "next/link";
import {
  MapPin, Globe, Clock, Users, IndianRupee, Flame, Calendar,
  CheckCircle2, Loader2, ArrowRight, Share2, ExternalLink, Layers
} from "lucide-react";
import { cn, formatCurrency, formatEventDate, formatEventTime } from "@/lib/utils";
import type { Event } from "@/types";

interface Props {
  event: Event;
  registeredCount: number;
}

type FormMode = "none" | "register" | "apply";

export default function PublicEventClient({ event, registeredCount }: Props) {
  const [mode, setMode] = useState<FormMode>("none");
  const [form, setForm] = useState({ name: "", email: "", phone: "", application_text: "" });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ message: string; paymentUrl?: string } | null>(null);
  const [error, setError] = useState("");

  const spotsLeft = event.capacity - registeredCount;
  const isFull = spotsLeft <= 0;

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const { publicApi } = await import("@/lib/api");
      const result: { message?: string; payment_url?: string } = event.approval_required
        ? await publicApi.apply(event.slug, {
            name: form.name,
            email: form.email,
            phone: form.phone || undefined,
            application_text: form.application_text,
          })
        : await publicApi.register(event.slug, {
            name: form.name,
            email: form.email,
            phone: form.phone || undefined,
          });

      if (result.payment_url) {
        window.location.href = result.payment_url;
      } else {
        setDone({ message: result.message ?? "You're registered!" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Please try again.");
    }
    setLoading(false);
  }

  function shareEvent() {
    if (navigator.share) {
      navigator.share({ title: event.title, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
    }
  }

  const eventTypeIcon = {
    offline: <MapPin className="w-4 h-4" />,
    online: <Globe className="w-4 h-4" />,
    hybrid: <Layers className="w-4 h-4" />,
  }[event.event_type];

  const eventTypeLabel = {
    offline: "In Person",
    online: "Online",
    hybrid: "Hybrid",
  }[event.event_type];

  return (
    <div className="min-h-screen bg-void-900">
      {/* Nav bar */}
      <nav className="sticky top-0 z-20 h-14 flex items-center justify-between px-4 sm:px-6 border-b border-white/5 bg-void-900/90 backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-flame-gradient flex items-center justify-center">
            <Flame className="w-3.5 h-3.5 text-void-900" />
          </div>
          <span className="font-display font-800 text-white text-base">Lantern</span>
        </Link>
        <button onClick={shareEvent} className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/10 text-sm text-zinc-400 hover:text-white transition-colors">
          <Share2 className="w-3.5 h-3.5" /> Share
        </button>
      </nav>

      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* ── LEFT: event info ─── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Poster */}
            {event.poster_url && (
              <div className="w-full aspect-video rounded-2xl overflow-hidden border border-white/5">
                <img src={event.poster_url} alt={event.title} className="w-full h-full object-cover" />
              </div>
            )}

            {/* Title & badges */}
            <div>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border"
                  style={{ background: "rgba(255,107,43,0.1)", borderColor: "rgba(255,107,43,0.25)", color: "#FF6B2B" }}>
                  {eventTypeIcon}
                  {eventTypeLabel}
                </span>
                {event.approval_required && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-blue-500/10 border border-blue-500/25 text-blue-400">
                    Curated · Approval required
                  </span>
                )}
                {event.ticket_price === 0 && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 border border-green-500/25 text-green-400">
                    Free
                  </span>
                )}
                {event.tags?.map((tag) => (
                  <span key={tag} className="px-2.5 py-0.5 rounded-full text-xs bg-void-700 text-zinc-500">
                    {tag}
                  </span>
                ))}
              </div>

              <h1 className="font-display font-800 text-2xl sm:text-4xl text-white mb-4 leading-tight">
                {event.title}
              </h1>

              {/* Meta */}
              <div className="space-y-2.5 mb-6">
                <div className="flex items-center gap-3 text-zinc-300 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-flame-500/10 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-4 h-4 text-flame-500" />
                  </div>
                  <div>
                    <div className="font-medium">{formatEventDate(event.start_time)}</div>
                    <div className="text-xs text-zinc-500">
                      {formatEventTime(event.start_time)} — {formatEventTime(event.end_time)} IST
                    </div>
                  </div>
                </div>

                {event.venue_name && (
                  <div className="flex items-center gap-3 text-zinc-300 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-flame-500/10 flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-4 h-4 text-flame-500" />
                    </div>
                    <div>
                      <div className="font-medium">{event.venue_name}</div>
                      {event.venue_address && <div className="text-xs text-zinc-500">{event.venue_address}</div>}
                    </div>
                  </div>
                )}

                {event.event_type !== "offline" && (
                  <div className="flex items-center gap-3 text-zinc-300 text-sm">
                    <div className="w-8 h-8 rounded-lg bg-flame-500/10 flex items-center justify-center flex-shrink-0">
                      <Globe className="w-4 h-4 text-flame-500" />
                    </div>
                    <div>
                      <div className="font-medium">Online event</div>
                      <div className="text-xs text-zinc-500">Join link shared after registration</div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 text-zinc-300 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-flame-500/10 flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4 text-flame-500" />
                  </div>
                  <div>
                    <div className="font-medium">
                      {isFull ? "Event full" : `${spotsLeft} spot${spotsLeft === 1 ? "" : "s"} left`}
                    </div>
                    <div className="text-xs text-zinc-500">{registeredCount} registered of {event.capacity}</div>
                  </div>
                </div>
              </div>

              {/* Capacity bar */}
              <div className="h-1.5 bg-void-700 rounded-full overflow-hidden mb-8">
                <div
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: `${Math.min((registeredCount / event.capacity) * 100, 100)}%`,
                    background: "linear-gradient(90deg, #FF6B2B, #FFD166)",
                  }}
                />
              </div>

              {/* Description */}
              {event.description && (
                <div className="prose prose-invert prose-sm max-w-none">
                  <h2 className="font-display font-700 text-white text-lg mb-3">About this event</h2>
                  <div className="text-zinc-400 leading-relaxed whitespace-pre-wrap text-sm">
                    {event.description}
                  </div>
                </div>
              )}
            </div>

            {/* Organizer */}
            {event.organizer_name && (
              <div className="glass-card p-5 flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-flame-gradient flex items-center justify-center text-void-900 font-bold text-sm flex-shrink-0">
                  {event.organizer_name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="text-xs text-zinc-500 mb-0.5">Organised by</div>
                  <div className="font-display font-700 text-white">{event.organizer_name}</div>
                  {event.organizer_contact && (
                    <div className="text-xs text-zinc-500">{event.organizer_contact}</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── RIGHT: registration card ─── */}
          <div className="lg:col-span-1">
            <div className="sticky top-20">
              <div className="ticket-card p-5">
                {/* Price */}
                <div className="mb-5">
                  <div className="flex items-baseline gap-2">
                    {event.ticket_price > 0 ? (
                      <>
                        <span className="font-display font-800 text-3xl text-white">
                          {formatCurrency(event.ticket_price)}
                        </span>
                        <span className="text-zinc-500 text-sm">/ person</span>
                      </>
                    ) : (
                      <span className="font-display font-800 text-3xl text-emerald-400">Free</span>
                    )}
                  </div>
                  {event.ticket_price > 0 && (
                    <div className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                      <IndianRupee className="w-3 h-3" /> Paid via UPI / Card through Razorpay
                    </div>
                  )}
                </div>

                {/* Spots indicator */}
                <div className={cn(
                  "text-xs font-medium px-2.5 py-1.5 rounded-lg mb-4 inline-flex",
                  isFull
                    ? "bg-red-500/10 text-red-400"
                    : spotsLeft <= 5
                    ? "bg-amber-500/10 text-amber-400"
                    : "bg-emerald-500/10 text-emerald-400"
                )}>
                  {isFull ? "Event is full" : `${spotsLeft} spot${spotsLeft === 1 ? "" : "s"} remaining`}
                </div>

                {/* Success state */}
                {done ? (
                  <div className="text-center py-4">
                    <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                    <h3 className="font-display font-700 text-white text-lg mb-2">You're in!</h3>
                    <p className="text-zinc-400 text-sm">{done.message}</p>
                    {done.paymentUrl && (
                      <a href={done.paymentUrl} className="btn-flame mt-4 w-full justify-center">
                        Complete payment <ArrowRight className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                ) : mode === "none" ? (
                  <div className="space-y-3">
                    {!isFull && (
                      <>
                        {event.approval_required ? (
                          <button
                            onClick={() => setMode("apply")}
                            className="btn-flame w-full justify-center"
                          >
                            Apply to join
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => setMode("register")}
                            className="btn-flame w-full justify-center"
                          >
                            {event.ticket_price > 0 ? "Register & Pay" : "Register free"}
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                      </>
                    )}

                    {event.approval_required && (
                      <div className="bg-blue-500/8 rounded-xl p-3 border border-blue-500/20">
                        <p className="text-xs text-blue-300 leading-relaxed">
                          <strong>Curated event.</strong> Submit your application and the organizer will review it.
                          You'll receive a payment link if approved.
                        </p>
                      </div>
                    )}

                    <button onClick={shareEvent}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/10 text-sm text-zinc-400 hover:text-white transition-colors">
                      <Share2 className="w-4 h-4" /> Share event
                    </button>

                    {/* Calendar */}
                    <a
                      href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${event.start_time.replace(/[-:]/g, "").slice(0, 15)}/${event.end_time.replace(/[-:]/g, "").slice(0, 15)}&details=${encodeURIComponent(event.description ?? "")}&location=${encodeURIComponent(event.venue_address ?? event.meeting_url ?? "")}`}
                      target="_blank"
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/10 text-sm text-zinc-400 hover:text-white transition-colors"
                    >
                      <Calendar className="w-4 h-4" /> Add to Google Calendar
                    </a>
                  </div>
                ) : (
                  /* Registration / Application form */
                  <form onSubmit={handleRegister} className="space-y-3">
                    <h3 className="font-display font-700 text-white text-sm mb-1">
                      {mode === "apply" ? "Apply to join" : "Register"}
                    </h3>

                    <input
                      value={form.name}
                      onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Your name *"
                      required
                      className="input-dark text-sm"
                    />
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Email address *"
                      required
                      className="input-dark text-sm"
                    />
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="Phone (optional)"
                      className="input-dark text-sm"
                    />

                    {mode === "apply" && (
                      <textarea
                        value={form.application_text}
                        onChange={(e) => setForm((p) => ({ ...p, application_text: e.target.value }))}
                        placeholder="Why do you want to attend? Share your background and goals..."
                        required
                        rows={4}
                        className="input-dark text-sm resize-none"
                      />
                    )}

                    {error && (
                      <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                        {error}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <button type="button" onClick={() => { setMode("none"); setError(""); }}
                        className="flex-1 py-2.5 rounded-xl border border-white/10 text-xs text-zinc-400 hover:text-white transition-colors">
                        Cancel
                      </button>
                      <button type="submit" disabled={loading} className="flex-1 btn-flame text-sm py-2.5">
                        {loading
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : mode === "apply"
                          ? "Submit"
                          : event.ticket_price > 0 ? "Pay now" : "Register"}
                      </button>
                    </div>

                    {event.ticket_price > 0 && mode === "register" && (
                      <p className="text-xs text-zinc-600 text-center">
                        You'll be redirected to Razorpay to pay {formatCurrency(event.ticket_price)}
                      </p>
                    )}
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
