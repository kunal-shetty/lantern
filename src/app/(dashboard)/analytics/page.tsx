"use client";

import { useEffect, useState } from "react";
import {
  BarChart3, TrendingUp, Users, IndianRupee, Eye,
  QrCode, CalendarDays, Award
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid
} from "recharts";
import { createClient } from "@/lib/supabase";
import { formatCurrency } from "@/lib/utils";
import type { Event, EventStats } from "@/types";

interface CombinedStats {
  event: Event;
  stats: EventStats;
}

export default function AnalyticsPage() {
  const supabase = createClient();
  const [data, setData] = useState<CombinedStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: events } = await supabase
        .from("events")
        .select("*")
        .eq("user_id", user.id)
        .order("start_time", { ascending: false });

      if (!events?.length) { setLoading(false); return; }

      const { data: statsData } = await supabase
        .from("event_stats")
        .select("*")
        .in("event_id", events.map((e) => e.id));

      const statsMap = Object.fromEntries((statsData ?? []).map((s: EventStats) => [s.event_id, s]));
      setData(events.map((e) => ({ event: e, stats: statsMap[e.id] ?? {} })));
      setLoading(false);
    }
    load();
  }, []);

  const totals = data.reduce(
    (acc, { stats: s }) => ({
      revenue: acc.revenue + (s.total_revenue ?? 0),
      registered: acc.registered + (s.registered_count ?? 0),
      checkedIn: acc.checkedIn + (s.checked_in_count ?? 0),
      events: acc.events + 1,
    }),
    { revenue: 0, registered: 0, checkedIn: 0, events: 0 }
  );

  const chartData = data.slice(0, 8).reverse().map(({ event, stats: s }) => ({
    name: event.title.slice(0, 12) + (event.title.length > 12 ? "…" : ""),
    registered: s.registered_count ?? 0,
    checked_in: s.checked_in_count ?? 0,
    revenue: s.total_revenue ?? 0,
  }));

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-void-700 border border-white/10 rounded-xl p-3 text-xs shadow-xl">
        <p className="text-white font-medium mb-2">{label}</p>
        {payload.map((p: any) => (
          <p key={p.dataKey} style={{ color: p.fill || p.stroke }}>
            {p.name}: {p.dataKey === "revenue" ? formatCurrency(p.value) : p.value}
          </p>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="p-6 animate-pulse space-y-4">
        <div className="h-8 bg-void-800 rounded-xl w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-void-800 rounded-2xl" />)}
        </div>
        <div className="h-64 bg-void-800 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="font-display font-800 text-2xl sm:text-3xl text-white">Analytics</h1>
        <p className="text-zinc-500 text-sm mt-1">Performance across all your events</p>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total revenue", value: formatCurrency(totals.revenue), icon: IndianRupee, color: "#FF6B2B" },
          { label: "Total registered", value: totals.registered, icon: Users, color: "#34d399" },
          { label: "Total checked in", value: totals.checkedIn, icon: QrCode, color: "#60a5fa" },
          { label: "Total events", value: totals.events, icon: CalendarDays, color: "#a78bfa" },
        ].map((s) => (
          <div key={s.label} className="glass-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <s.icon className="w-4 h-4" style={{ color: s.color }} />
              <span className="text-xs text-zinc-500">{s.label}</span>
            </div>
            <div className="font-display font-800 text-2xl" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      {chartData.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Registration chart */}
          <div className="glass-card p-5">
            <h3 className="font-display font-700 text-white text-sm mb-5">Attendees per event</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} barGap={4}>
                <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.03)" }} />
                <Bar dataKey="registered" fill="#FF6B2B" name="Registered" radius={[4, 4, 0, 0]} />
                <Bar dataKey="checked_in" fill="#34d399" name="Checked in" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Revenue chart */}
          <div className="glass-card p-5">
            <h3 className="font-display font-700 text-white text-sm mb-5">Revenue per event</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="revenue" stroke="#FF6B2B" strokeWidth={2}
                  dot={{ fill: "#FF6B2B", r: 3 }} activeDot={{ r: 5 }} name="Revenue" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Per-event breakdown */}
      <div className="glass-card overflow-hidden">
        <div className="px-5 py-4 border-b border-white/5">
          <h3 className="font-display font-700 text-white text-sm">Event breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                {["Event", "Status", "Registered", "Checked in", "Revenue", "Attendance %"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-zinc-500 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(({ event, stats: s }) => (
                <tr key={event.id} className="border-b border-white/5 last:border-0 table-row-hover">
                  <td className="px-4 py-3">
                    <div className="text-white font-medium text-sm">{event.title}</div>
                    <div className="text-xs text-zinc-500">
                      {new Date(event.start_time).toLocaleDateString("en-IN")}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      event.status === "published" ? "bg-green-500/15 text-green-400"
                      : event.status === "completed" ? "bg-blue-500/15 text-blue-400"
                      : "bg-zinc-500/15 text-zinc-400"
                    }`}>
                      {event.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-zinc-300">{s.registered_count ?? 0}/{event.capacity}</td>
                  <td className="px-4 py-3 text-zinc-300">{s.checked_in_count ?? 0}</td>
                  <td className="px-4 py-3 text-flame-500 font-medium">{formatCurrency(s.total_revenue ?? 0)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-void-900 rounded-full overflow-hidden">
                        <div className="h-1.5 rounded-full"
                          style={{
                            width: `${s.attendance_rate_pct ?? 0}%`,
                            background: "linear-gradient(90deg, #FF6B2B, #FFD166)",
                          }} />
                      </div>
                      <span className="text-xs text-zinc-400">{s.attendance_rate_pct ?? 0}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-zinc-500 text-sm">
                    No events yet. Create your first event to see analytics.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
