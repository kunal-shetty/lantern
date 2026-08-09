"use client";

import { useEffect, useState } from "react";
import { use } from "react";
import Link from "next/link";
import {
  ArrowLeft, Users, IndianRupee, QrCode, BarChart3, Bell,
  Award, ExternalLink, Copy, Clock, MapPin, Globe, Edit,
  CheckCircle2, XCircle, Loader2, Sparkles, TrendingUp
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import { cn, formatCurrency, formatEventDateTime, getStatusColor, getEventTypeLabel } from "@/lib/utils";
import type { Event, Attendee, EventStats } from "@/types";

export default function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const supabase = createClient();

  const [event, setEvent] = useState<Event | null>(null);
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [stats, setStats] = useState<EventStats | null>(null);
  const [tab, setTab] = useState<"overview" | "attendees" | "analytics">("overview");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => { loadData(); }, [id]);

  async function loadData() {
    const [eventRes, attendeesRes, statsRes] = await Promise.all([
      supabase.from("events").select("*").eq("id", id).single(),
      supabase.from("attendees").select("*").eq("event_id", id).order("created_at", { ascending: false }),
      supabase.from("event_stats").select("*").eq("event_id", id).single(),
    ]);
    setEvent(eventRes.data);
    setAttendees(attendeesRes.data ?? []);
    setStats(statsRes.data);
    setLoading(false);
  }

  async function approveAttendee(attendeeId: string) {
    setActionLoading(attendeeId);
    const res = await fetch(`/api/attendees/${attendeeId}/approve`, { method: "POST" });
    if (res.ok) {
      setAttendees((prev) => prev.map((a) =>
        a.id === attendeeId ? { ...a, status: "approved", approved_at: new Date().toISOString() } : a
      ));
    }
    setActionLoading(null);
  }

  async function rejectAttendee(attendeeId: string) {
    setActionLoading(attendeeId + "-reject");
    const res = await fetch(`/api/attendees/${attendeeId}/reject`, { method: "POST" });
    if (res.ok) {
      setAttendees((prev) => prev.map((a) =>
        a.id === attendeeId ? { ...a, status: "rejected", rejected_at: new Date().toISOString() } : a
      ));
    }
    setActionLoading(null);
  }

  async function scoreApplication(attendee: Attendee) {
    if (!event || !attendee.application_text) return;
    setActionLoading(attendee.id + "-ai");
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "score_application",
        context: {
          event_title: event.title,
          event_description: event.description,
          applicant_name: attendee.name,
          application_text: attendee.application_text,
          attendee_id: attendee.id,
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setAttendees((prev) => prev.map((a) =>
        a.id === attendee.id
          ? { ...a, ai_fit_score: data.score, ai_fit_summary: data.summary }
          : a
      ));
    }
    setActionLoading(null);
  }

  async function sendCertificates() {
    await fetch("/api/certificates/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_id: id }),
    });
    alert("Certificates sent!");
  }

  function copyLink() {
    if (!event) return;
    navigator.clipboard.writeText(`${window.location.origin}/event/${event.slug}`);
  }

  const filteredAttendees = attendees.filter((a) => {
    const matchSearch = !search || a.name.toLowerCase().includes(search.toLowerCase()) || a.email.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (loading || !event) {
    return (
      <div className="p-6 animate-pulse space-y-4">
        <div className="h-8 bg-void-800 rounded-xl w-64" />
        <div className="h-40 bg-void-800 rounded-2xl" />
      </div>
    );
  }

  const publicUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/event/${event.slug}`;

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Back */}
      <Link href="/events" className="inline-flex items-center gap-2 text-zinc-500 hover:text-white text-sm transition-colors">
        <ArrowLeft className="w-4 h-4" /> All events
      </Link>

      {/* Header */}
      <div className="glass-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          {event.poster_url && (
            <img src={event.poster_url} alt="" className="w-full sm:w-32 h-24 sm:h-24 object-cover rounded-xl flex-shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className={cn("status-badge", getStatusColor(event.status))}>{event.status}</span>
              <span className="text-xs text-zinc-500">{getEventTypeLabel(event.event_type)}</span>
              {event.approval_required && (
                <span className="status-badge bg-blue-500/15 text-blue-400 border border-blue-500/25">Approval required</span>
              )}
            </div>

            <h1 className="font-display font-800 text-xl sm:text-2xl text-white mb-2">{event.title}</h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {formatEventDateTime(event.start_time)}
              </span>
              {event.venue_name && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {event.venue_name}
                </span>
              )}
              {event.meeting_url && (
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Online
                </span>
              )}
              {event.ticket_price > 0 && (
                <span className="text-flame-500 font-medium">{formatCurrency(event.ticket_price)}</span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 flex-shrink-0">
            <button onClick={copyLink} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white transition-colors">
              <Copy className="w-4 h-4" /> Copy link
            </button>
            <Link href={`/event/${event.slug}`} target="_blank"
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white transition-colors">
              <ExternalLink className="w-4 h-4" /> View page
            </Link>
            <Link href={`/events/${id}/edit`}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white transition-colors">
              <Edit className="w-4 h-4" /> Edit
            </Link>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Revenue", value: formatCurrency(stats?.total_revenue ?? 0), icon: IndianRupee, color: "#FF6B2B" },
          { label: "Registered", value: `${stats?.registered_count ?? 0}/${event.capacity}`, icon: Users, color: "#34d399" },
          { label: "Checked in", value: stats?.checked_in_count ?? 0, icon: QrCode, color: "#60a5fa" },
          { label: "Waitlisted", value: stats?.waitlisted_count ?? 0, icon: TrendingUp, color: "#a78bfa" },
        ].map((s) => (
          <div key={s.label} className="glass-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <s.icon className="w-4 h-4" style={{ color: s.color }} />
              <span className="text-xs text-zinc-500">{s.label}</span>
            </div>
            <div className="font-display font-800 text-xl" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-void-800 border border-white/5 w-fit">
        {(["overview", "attendees", "analytics"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn(
              "px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all",
              tab === t ? "bg-flame-500 text-void-900" : "text-zinc-400 hover:text-white"
            )}>
            {t}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW TAB ─── */}
      {tab === "overview" && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="glass-card p-5">
            <h3 className="font-display font-700 text-white text-sm mb-4">Actions</h3>
            <div className="space-y-2">
              <Link href="/scan" className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors text-sm text-zinc-300">
                <QrCode className="w-4 h-4 text-flame-500" /> Open QR scanner
              </Link>
              <button onClick={sendCertificates} className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors text-sm text-zinc-300 text-left">
                <Award className="w-4 h-4 text-amber-400" /> Send certificates
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-white/5 transition-colors text-sm text-zinc-300 text-left">
                <Bell className="w-4 h-4 text-violet-400" /> Send reminder
              </button>
            </div>
          </div>

          <div className="glass-card p-5">
            <h3 className="font-display font-700 text-white text-sm mb-4">Event link</h3>
            <div className="bg-void-900 rounded-xl p-3 flex items-center gap-2 border border-white/5">
              <span className="text-xs text-zinc-400 flex-1 truncate">{publicUrl}</span>
              <button onClick={copyLink} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors flex-shrink-0">
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>
            <div className="mt-3 space-y-1">
              <a href={`https://wa.me/?text=Join%20my%20event%3A%20${encodeURIComponent(publicUrl)}`} target="_blank"
                className="flex items-center gap-2 text-sm text-green-400 hover:text-green-300">
                <ExternalLink className="w-3.5 h-3.5" /> Share on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ── ATTENDEES TAB ─── */}
      {tab === "attendees" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..." className="input-dark flex-1 text-sm" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
              className="input-dark text-sm w-auto">
              {["all", "waitlisted", "approved", "rejected", "registered", "checked_in"].map((s) => (
                <option key={s} value={s}>{s === "all" ? "All statuses" : s}</option>
              ))}
            </select>
          </div>

          <div className="glass-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/5">
                    {["Name / Email", "Applied", "Status", "AI Score", "Actions"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs text-zinc-500 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-dim">
                  {filteredAttendees.map((a) => (
                    <tr key={a.id} className="table-row-hover">
                      <td className="px-4 py-3">
                        <div className="font-medium text-white">{a.name}</div>
                        <div className="text-xs text-zinc-500">{a.email}</div>
                        {a.phone && <div className="text-xs text-zinc-600">{a.phone}</div>}
                        {a.application_text && (
                          <div className="text-xs text-zinc-600 mt-1 max-w-xs line-clamp-1">
                            "{a.application_text}"
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">
                        {new Date(a.created_at).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn("status-badge", getStatusColor(a.status))}>{a.status}</span>
                        {a.payment_status === "paid" && (
                          <span className="ml-1 status-badge bg-green-500/15 text-green-400 border border-green-500/25">paid</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {a.ai_fit_score != null ? (
                          <div>
                            <div className="flex items-center gap-1">
                              <span className="font-bold text-sm" style={{ color: a.ai_fit_score >= 7 ? "#34d399" : a.ai_fit_score >= 4 ? "#fbbf24" : "#f87171" }}>
                                {a.ai_fit_score}/10
                              </span>
                            </div>
                            {a.ai_fit_summary && <div className="text-xs text-zinc-600 max-w-xs line-clamp-1">{a.ai_fit_summary}</div>}
                          </div>
                        ) : a.application_text ? (
                          <button onClick={() => scoreApplication(a)} disabled={actionLoading === a.id + "-ai"}
                            className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 transition-colors">
                            {actionLoading === a.id + "-ai"
                              ? <Loader2 className="w-3 h-3 animate-spin" />
                              : <Sparkles className="w-3 h-3" />}
                            Score
                          </button>
                        ) : (
                          <span className="text-xs text-zinc-600">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {a.status === "waitlisted" && (
                          <div className="flex items-center gap-2">
                            <button onClick={() => approveAttendee(a.id)}
                              disabled={actionLoading === a.id}
                              className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 px-2 py-1 rounded-lg bg-emerald-500/10 transition-colors">
                              {actionLoading === a.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                              Approve
                            </button>
                            <button onClick={() => rejectAttendee(a.id)}
                              disabled={actionLoading === a.id + "-reject"}
                              className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 px-2 py-1 rounded-lg bg-red-500/10 transition-colors">
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          </div>
                        )}
                        {a.ticket_code && (
                          <span className="text-xs font-mono text-zinc-500">{a.ticket_code}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredAttendees.length === 0 && (
                <div className="text-center py-12 text-zinc-500 text-sm">
                  No attendees found.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── ANALYTICS TAB ─── */}
      {tab === "analytics" && (
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { label: "Total applications", value: stats?.total_applications ?? 0 },
            { label: "Approved", value: stats?.approved_count ?? 0 },
            { label: "Registered (paid)", value: stats?.registered_count ?? 0 },
            { label: "Checked in", value: stats?.checked_in_count ?? 0 },
            { label: "Attendance rate", value: `${stats?.attendance_rate_pct ?? 0}%` },
            { label: "Total revenue", value: formatCurrency(stats?.total_revenue ?? 0) },
          ].map((s) => (
            <div key={s.label} className="glass-card p-5 flex justify-between items-center">
              <span className="text-zinc-400 text-sm">{s.label}</span>
              <span className="font-display font-800 text-xl text-white">{s.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
