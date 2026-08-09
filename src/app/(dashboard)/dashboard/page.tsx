"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus, TrendingUp, Users, IndianRupee, CalendarDays,
  ArrowRight, Zap, ChevronRight, Clock, MapPin, Globe, ExternalLink
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn, formatCurrency, formatEventDate, formatEventTime, getStatusColor, getEventTypeLabel } from "@/lib/utils";
import type { Event, EventStats, Profile } from "@/types";

export default function DashboardPage() {
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [stats, setStats] = useState<EventStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const [profileRes, eventsRes, statsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase.from("events").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
        supabase.from("event_stats").select("*").in(
          "event_id",
          eventsRes?.data?.map((e: Event) => e.id) ?? []
        ),
      ]);

      setProfile(profileRes.data);
      setEvents(eventsRes.data ?? []);
      // Re-fetch stats now we have event IDs
      const eventIds = (eventsRes.data ?? []).map((e: Event) => e.id);
      if (eventIds.length) {
        const { data: statsData } = await supabase
          .from("event_stats")
          .select("*")
          .in("event_id", eventIds);
        setStats(statsData ?? []);
      }
      setLoading(false);
    }
    load();
  }, []);

  // Aggregate totals
  const totalRevenue = stats.reduce((s, e) => s + (e.total_revenue ?? 0), 0);
  const totalAttendees = stats.reduce((s, e) => s + (e.registered_count ?? 0), 0);
  const totalCheckedIn = stats.reduce((s, e) => s + (e.checked_in_count ?? 0), 0);
  const publishedCount = events.filter((e) => e.status === "published").length;

  const statCards = [
    { label: "Total revenue", value: formatCurrency(totalRevenue), icon: IndianRupee, color: "#FF6B2B", bg: "rgba(255,107,43,0.1)" },
    { label: "Registered", value: totalAttendees, icon: Users, color: "#34d399", bg: "rgba(52,211,153,0.1)" },
    { label: "Checked in", value: totalCheckedIn, icon: TrendingUp, color: "#60a5fa", bg: "rgba(96,165,250,0.1)" },
    { label: "Active events", value: publishedCount, icon: CalendarDays, color: "#a78bfa", bg: "rgba(167,139,250,0.1)" },
  ];

  const upcomingEvents = events.filter((e) => e.status === "published" && new Date(e.start_time) > new Date());

  function getEventStats(eventId: string) {
    return stats.find((s) => s.event_id === eventId);
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  if (loading) {
    return (
      <div className="p-6 space-y-6 animate-pulse">
        <div className="h-8 bg-void-500 rounded-xl w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-void-500 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-8 max-w-7xl mx-auto">
      {/* ── Header ────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-zinc-500 text-sm mb-1">{greeting} 👋</p>
          <h1 className="font-display font-800 text-2xl sm:text-3xl text-white">
            {profile?.name ?? "Organizer"}
          </h1>
        </div>
        <Link href="/events/create" className="btn-flame self-start sm:self-auto">
          <Plus className="w-4 h-4" /> New event
        </Link>
      </div>

      {/* ── Stats grid ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="glass-card p-5 glow-border">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center mb-4"
              style={{ background: card.bg }}
            >
              <card.icon className="w-4 h-4" style={{ color: card.color }} />
            </div>
            <div
              className="font-display font-800 text-2xl sm:text-3xl mb-1"
              style={{ color: card.color }}
            >
              {card.value}
            </div>
            <div className="text-zinc-500 text-sm">{card.label}</div>
          </div>
        ))}
      </div>

      {/* ── Main grid ─────────────────────────────────────────── */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Events list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-700 text-lg text-white">Your events</h2>
            <Link href="/events" className="text-sm text-flame-500 hover:text-flame-400 flex items-center gap-1">
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          {events.length === 0 ? (
            <div className="glass-card p-10 text-center">
              <div className="w-14 h-14 rounded-2xl bg-flame-500/10 flex items-center justify-center mx-auto mb-4">
                <CalendarDays className="w-7 h-7 text-flame-500" />
              </div>
              <h3 className="font-display font-700 text-white text-lg mb-2">No events yet</h3>
              <p className="text-zinc-400 text-sm mb-6">
                Create your first event in under 60 seconds.
              </p>
              <Link href="/events/create" className="btn-flame inline-flex">
                <Plus className="w-4 h-4" /> Create event
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((event) => {
                const es = getEventStats(event.id);
                const registeredPct = es && event.capacity
                  ? Math.round((es.registered_count / event.capacity) * 100)
                  : 0;

                return (
                  <Link
                    key={event.id}
                    href={`/events/${event.id}`}
                    className="glass-card p-4 glow-border flex items-start gap-4 group"
                  >
                    {/* Poster or placeholder */}
                    <div
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl flex-shrink-0 flex items-center justify-center text-2xl overflow-hidden"
                      style={{ background: "linear-gradient(135deg, rgba(255,107,43,0.2), rgba(255,209,102,0.1))" }}
                    >
                      {event.poster_url ? (
                        <img src={event.poster_url} alt="" className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        <CalendarDays className="w-6 h-6 text-flame-500/60" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h3 className="font-display font-700 text-white text-sm leading-snug group-hover:text-flame-400 transition-colors truncate">
                          {event.title}
                        </h3>
                        <span className={cn("status-badge text-xs flex-shrink-0", getStatusColor(event.status))}>
                          {event.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 mb-3">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatEventDate(event.start_time)} · {formatEventTime(event.start_time)}
                        </span>
                        <span className="flex items-center gap-1">
                          {event.event_type === "offline" ? (
                            <MapPin className="w-3 h-3" />
                          ) : (
                            <Globe className="w-3 h-3" />
                          )}
                          {getEventTypeLabel(event.event_type)}
                        </span>
                        {event.ticket_price > 0 && (
                          <span className="text-flame-500 font-medium">
                            {formatCurrency(event.ticket_price)}
                          </span>
                        )}
                      </div>

                      {/* Capacity bar */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-void-900 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-1.5 rounded-full transition-all"
                            style={{
                              width: `${Math.min(registeredPct, 100)}%`,
                              background: registeredPct > 85
                                ? "linear-gradient(90deg, #ef4444, #f87171)"
                                : "linear-gradient(90deg, #FF6B2B, #FFD166)",
                            }}
                          />
                        </div>
                        <span className="text-xs text-zinc-500 flex-shrink-0">
                          {es?.registered_count ?? 0}/{event.capacity}
                        </span>
                      </div>
                    </div>

                    <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-flame-500 transition-colors flex-shrink-0 mt-1" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Right panel */}
        <div className="space-y-4">
          {/* Quick actions */}
          <div className="glass-card p-5">
            <h3 className="font-display font-700 text-white text-sm mb-4">Quick actions</h3>
            <div className="space-y-2">
              {[
                { label: "Create event", href: "/events/create", icon: Plus },
                { label: "Scan QR ticket", href: "/scan", icon: Zap },
                { label: "View analytics", href: "/analytics", icon: TrendingUp },
              ].map((a) => (
                <Link
                  key={a.label}
                  href={a.href}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-zinc-300 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <a.icon className="w-4 h-4 text-flame-500" />
                  {a.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Upcoming events */}
          {upcomingEvents.length > 0 && (
            <div className="glass-card p-5">
              <h3 className="font-display font-700 text-white text-sm mb-4">Upcoming</h3>
              <div className="space-y-3">
                {upcomingEvents.slice(0, 3).map((e) => (
                  <div key={e.id} className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center"
                      style={{ background: "rgba(255,107,43,0.1)" }}>
                      <CalendarDays className="w-3.5 h-3.5 text-flame-500" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm text-white font-medium truncate">{e.title}</div>
                      <div className="text-xs text-zinc-500">{formatEventDate(e.start_time)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Plan widget */}
          <div
            className="rounded-2xl p-5 border"
            style={{
              background: "linear-gradient(135deg, rgba(255,107,43,0.08), rgba(255,209,102,0.04))",
              borderColor: "rgba(255,107,43,0.15)",
            }}
          >
            <div className="text-xs font-bold uppercase tracking-widest text-flame-500 mb-2">
              {profile?.plan ?? "lite"} plan
            </div>
            <p className="text-sm text-zinc-400 mb-4">
              {profile?.plan === "lite"
                ? "Upgrade to Pro for unlimited events and 100 attendees."
                : profile?.plan === "pro"
                ? "Go Quantum for AI tools and unlimited attendees."
                : "You're on a premium plan. Enjoy!"}
            </p>
            {(profile?.plan === "lite" || profile?.plan === "pro") && (
              <Link href="/#pricing" className="text-sm font-bold text-flame-500 hover:text-flame-400 flex items-center gap-1">
                Upgrade <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
