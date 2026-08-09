"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus, Search, CalendarDays, Users, IndianRupee, MoreVertical,
  Eye, Edit, Trash2, Globe, MapPin, Clock, ExternalLink
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn, formatCurrency, formatEventDate, formatEventTime, getStatusColor, getEventTypeLabel } from "@/lib/utils";
import type { Event, EventStats } from "@/types";

const STATUS_FILTERS = ["all", "draft", "published", "completed", "cancelled"] as const;

export default function EventsPage() {
  const supabase = createClient();
  const [events, setEvents] = useState<Event[]>([]);
  const [stats, setStats] = useState<Record<string, EventStats>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("all");
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data } = await supabase
      .from("events")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    setEvents(data ?? []);

    if (data?.length) {
      const { data: statsData } = await supabase
        .from("event_stats")
        .select("*")
        .in("event_id", data.map((e) => e.id));

      const statsMap: Record<string, EventStats> = {};
      (statsData ?? []).forEach((s: EventStats) => { statsMap[s.event_id] = s; });
      setStats(statsMap);
    }
    setLoading(false);
  }

  async function deleteEvent(id: string) {
    if (!confirm("Delete this event? This cannot be undone.")) return;
    await supabase.from("events").delete().eq("id", id);
    setEvents((prev) => prev.filter((e) => e.id !== id));
  }

  async function publishEvent(id: string) {
    await supabase.from("events").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id);
    setEvents((prev) => prev.map((e) => e.id === id ? { ...e, status: "published" } : e));
  }

  const filtered = events.filter((e) => {
    const matchSearch = !search || e.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-800 text-2xl sm:text-3xl text-white">Events</h1>
          <p className="text-zinc-500 text-sm mt-1">Manage all your events in one place</p>
        </div>
        <Link href="/events/create" className="btn-flame self-start sm:self-auto text-sm">
          <Plus className="w-4 h-4" /> New event
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="input-dark pl-10 text-sm"
          />
        </div>
        <div className="flex gap-1 p-1 rounded-xl border border-white/5 bg-void-800 self-start">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-all",
                statusFilter === f
                  ? "bg-flame-500 text-void-900"
                  : "text-zinc-400 hover:text-white"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Events grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-52 bg-void-800 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-14 text-center">
          <CalendarDays className="w-10 h-10 text-zinc-600 mx-auto mb-4" />
          <h3 className="font-display font-700 text-white text-lg mb-2">
            {search || statusFilter !== "all" ? "No events match" : "No events yet"}
          </h3>
          <p className="text-zinc-500 text-sm mb-6">
            {search || statusFilter !== "all"
              ? "Try adjusting your filters."
              : "Create your first event in under 60 seconds."}
          </p>
          {!search && statusFilter === "all" && (
            <Link href="/events/create" className="btn-flame inline-flex text-sm">
              <Plus className="w-4 h-4" /> Create event
            </Link>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((event) => {
            const es = stats[event.id];
            const registeredPct = es && event.capacity
              ? Math.round((es.registered_count / event.capacity) * 100)
              : 0;

            return (
              <div key={event.id} className="glass-card glow-border flex flex-col overflow-hidden group">
                {/* Poster */}
                <div className="relative h-36 overflow-hidden"
                  style={{ background: "linear-gradient(135deg, rgba(255,107,43,0.15), rgba(255,209,102,0.08))" }}>
                  {event.poster_url ? (
                    <img src={event.poster_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <CalendarDays className="w-10 h-10 text-flame-500/30" />
                    </div>
                  )}
                  {/* Status badge */}
                  <span className={cn("absolute top-3 left-3 status-badge text-xs", getStatusColor(event.status))}>
                    {event.status}
                  </span>
                  {/* Menu */}
                  <div className="absolute top-3 right-3">
                    <button
                      onClick={(e) => { e.preventDefault(); setMenuOpen(menuOpen === event.id ? null : event.id); }}
                      className="w-7 h-7 rounded-lg bg-black/50 backdrop-blur flex items-center justify-center text-white hover:bg-black/70 transition-colors"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {menuOpen === event.id && (
                      <div className="absolute right-0 top-9 w-44 bg-void-700 border border-white/10 rounded-xl overflow-hidden shadow-xl z-20">
                        <Link href={`/events/${event.id}`}
                          className="flex items-center gap-2 px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5">
                          <Eye className="w-4 h-4" /> View
                        </Link>
                        <Link href={`/events/${event.id}/edit`}
                          className="flex items-center gap-2 px-3 py-2.5 text-sm text-zinc-300 hover:bg-white/5">
                          <Edit className="w-4 h-4" /> Edit
                        </Link>
                        {event.status !== "published" && (
                          <button onClick={() => publishEvent(event.id)}
                            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-emerald-400 hover:bg-emerald-500/5">
                            <ExternalLink className="w-4 h-4" /> Publish
                          </button>
                        )}
                        {event.status === "published" && (
                          <Link href={`/event/${event.slug}`} target="_blank"
                            className="flex items-center gap-2 px-3 py-2.5 text-sm text-blue-400 hover:bg-blue-500/5">
                            <ExternalLink className="w-4 h-4" /> Public page
                          </Link>
                        )}
                        <button onClick={() => deleteEvent(event.id)}
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-400 hover:bg-red-500/5">
                          <Trash2 className="w-4 h-4" /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Content */}
                <Link href={`/events/${event.id}`} className="p-4 flex-1 flex flex-col">
                  <h3 className="font-display font-700 text-white text-sm leading-snug mb-2 group-hover:text-flame-400 transition-colors line-clamp-2">
                    {event.title}
                  </h3>

                  <div className="space-y-1.5 mb-4 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Clock className="w-3 h-3 flex-shrink-0" />
                      {formatEventDate(event.start_time)} · {formatEventTime(event.start_time)}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                      {event.event_type === "offline" ? (
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                      ) : (
                        <Globe className="w-3 h-3 flex-shrink-0" />
                      )}
                      {getEventTypeLabel(event.event_type)}
                      {event.venue_name && ` · ${event.venue_name}`}
                    </div>
                  </div>

                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    {[
                      { icon: Users, value: es?.registered_count ?? 0, label: "reg" },
                      { icon: IndianRupee, value: es ? formatCurrency(es.total_revenue) : "₹0", label: "rev" },
                      { icon: CalendarDays, value: es?.checked_in_count ?? 0, label: "in" },
                    ].map((s) => (
                      <div key={s.label} className="bg-void-900 rounded-lg p-2 text-center">
                        <div className="text-xs font-bold text-white">{s.value}</div>
                        <div className="text-[10px] text-zinc-600">{s.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Capacity bar */}
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-void-900 rounded-full h-1 overflow-hidden">
                      <div
                        className="h-1 rounded-full"
                        style={{
                          width: `${Math.min(registeredPct, 100)}%`,
                          background: registeredPct > 85
                            ? "linear-gradient(90deg, #ef4444, #f87171)"
                            : "linear-gradient(90deg, #FF6B2B, #FFD166)",
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-zinc-500 flex-shrink-0">
                      {es?.registered_count ?? 0}/{event.capacity}
                    </span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
