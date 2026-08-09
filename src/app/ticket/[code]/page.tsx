"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Flame, Download, Calendar, MapPin, Globe, Clock, CheckCircle2, ExternalLink } from "lucide-react";
import { formatEventDateTime, formatCurrency } from "@/lib/utils";
import type { Attendee, Event } from "@/types";

interface TicketData {
  attendee: Attendee;
  event: Event;
}

export default function TicketPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [data, setData] = useState<TicketData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/tickets/${code}`);
      if (!res.ok) {
        setError("Ticket not found or invalid.");
        setLoading(false);
        return;
      }
      const ticketData: TicketData = await res.json();
      setData(ticketData);

      // Generate QR code
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(ticketData.attendee.ticket_code ?? code, {
          width: 280,
          margin: 2,
          color: { dark: "#FF6B2B", light: "#141420" },
          errorCorrectionLevel: "H",
        });
        setQrDataUrl(url);
      } catch {}

      setLoading(false);
    }
    load();
  }, [code]);

  if (loading) {
    return (
      <div className="min-h-screen bg-void-900 flex items-center justify-center">
        <div className="animate-pulse text-zinc-500">Loading ticket…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-void-900 flex flex-col items-center justify-center px-4 text-center">
        <div className="text-6xl mb-4">🎟</div>
        <h1 className="font-display font-800 text-2xl text-white mb-2">Ticket not found</h1>
        <p className="text-zinc-500 mb-6">{error}</p>
        <Link href="/" className="btn-flame">Back to Lantern</Link>
      </div>
    );
  }

  const { attendee, event } = data;
  const isCheckedIn = attendee.status === "checked_in";
  const isOnline = event.event_type === "online" || event.event_type === "hybrid";
  const isOffline = event.event_type === "offline" || event.event_type === "hybrid";

  return (
    <div className="min-h-screen bg-void-900">
      {/* Nav */}
      <nav className="h-14 flex items-center px-4 border-b border-white/5">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-flame-gradient flex items-center justify-center">
            <Flame className="w-3.5 h-3.5 text-void-900" />
          </div>
          <span className="font-display font-800 text-white">Lantern</span>
        </Link>
      </nav>

      <div className="max-w-sm mx-auto px-4 py-8">
        {/* Ticket card */}
        <div className="ticket-card">
          {/* Header stripe */}
          <div className="p-5 border-b border-flame-500/20">
            <div className="text-xs text-flame-500 font-bold uppercase tracking-widest mb-2">
              🎟 Event Ticket
            </div>
            <h1 className="font-display font-800 text-xl text-white leading-tight">{event.title}</h1>
          </div>

          {/* QR */}
          <div className="p-6 flex flex-col items-center border-b border-dashed border-flame-500/20 relative">
            {/* Notches */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-8 bg-void-900 rounded-r-full" />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-4 h-8 bg-void-900 rounded-l-full" />

            {isCheckedIn ? (
              <div className="flex flex-col items-center">
                <CheckCircle2 className="w-20 h-20 text-emerald-400 mb-3" />
                <div className="text-emerald-400 font-display font-700 text-lg">Checked in ✓</div>
                {attendee.checked_in_at && (
                  <div className="text-xs text-zinc-500 mt-1">
                    {new Date(attendee.checked_in_at).toLocaleString("en-IN")}
                  </div>
                )}
              </div>
            ) : qrDataUrl ? (
              <div className="rounded-xl overflow-hidden p-2 bg-void-800 border border-white/10">
                <img src={qrDataUrl} alt="QR Code" className="w-56 h-56" />
              </div>
            ) : (
              <div className="w-56 h-56 rounded-xl bg-void-800 flex items-center justify-center">
                <div className="text-zinc-600 text-sm">Loading QR…</div>
              </div>
            )}

            <div className="mt-4 font-mono text-2xl font-800 tracking-widest text-white">
              {attendee.ticket_code ?? code}
            </div>
            <div className="text-xs text-zinc-500 mt-1">Show this at the venue</div>
          </div>

          {/* Attendee & event details */}
          <div className="p-5 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Name</span>
              <span className="text-white font-medium">{attendee.name}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-zinc-500">Email</span>
              <span className="text-white text-xs">{attendee.email}</span>
            </div>
            <div className="border-t border-white/5 pt-3 space-y-2">
              <div className="flex items-center gap-2 text-sm text-zinc-300">
                <Clock className="w-3.5 h-3.5 text-flame-500 flex-shrink-0" />
                {formatEventDateTime(event.start_time)}
              </div>
              {isOffline && event.venue_name && (
                <div className="flex items-start gap-2 text-sm text-zinc-300">
                  <MapPin className="w-3.5 h-3.5 text-flame-500 flex-shrink-0 mt-0.5" />
                  <span>
                    {event.venue_name}
                    {event.venue_address && <><br /><span className="text-xs text-zinc-500">{event.venue_address}</span></>}
                  </span>
                </div>
              )}
              {event.ticket_price > 0 && attendee.payment_status === "paid" && (
                <div className="flex items-center gap-2 text-sm text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  Paid · {formatCurrency(attendee.payment_amount ?? event.ticket_price)}
                </div>
              )}
            </div>

            {/* Join button for online events */}
            {isOnline && event.meeting_url && attendee.payment_status === "paid" && (
              <a
                href={event.meeting_url}
                target="_blank"
                className="btn-flame w-full justify-center mt-2"
              >
                <ExternalLink className="w-4 h-4" />
                Join event
              </a>
            )}

            {/* Calendar */}
            <a
              href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${event.start_time.replace(/[-:]/g, "").slice(0, 15)}/${event.end_time.replace(/[-:]/g, "").slice(0, 15)}`}
              target="_blank"
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-white/10 text-xs text-zinc-400 hover:text-white transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" /> Add to Calendar
            </a>
          </div>
        </div>

        <div className="text-center mt-6 text-xs text-zinc-600">
          Powered by <span className="text-flame-500">Lantern</span>
        </div>
      </div>
    </div>
  );
}
