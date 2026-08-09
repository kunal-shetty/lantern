"use client";

import { useState, useEffect, useRef } from "react";
import { QrCode, CheckCircle2, XCircle, AlertCircle, Camera, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type ScanResult = {
  success: boolean;
  message: string;
  attendee?: { name: string; event_title: string; ticket_code: string };
};

export default function ScanPage() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [tab, setTab] = useState<"scan" | "manual">("scan");
  const scannerRef = useRef<HTMLDivElement>(null);
  const html5QrRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (html5QrRef.current) {
        try { html5QrRef.current.stop(); } catch {}
      }
    };
  }, []);

  async function startScanner() {
    setScanning(true);
    setResult(null);

    try {
      const { Html5QrcodeScanner } = await import("html5-qrcode");
      html5QrRef.current = new Html5QrcodeScanner(
        "qr-reader",
        { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
        false
      );
      html5QrRef.current.render(
        async (decodedText: string) => {
          html5QrRef.current.clear();
          setScanning(false);
          await processCode(decodedText);
        },
        () => {}
      );
    } catch {
      setScanning(false);
    }
  }

  function stopScanner() {
    try { html5QrRef.current?.clear(); } catch {}
    setScanning(false);
  }

  async function processCode(code: string) {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket_code: code.trim().toUpperCase() }),
      });
      const data = await res.json();
      setResult(data);
    } catch {
      setResult({ success: false, message: "Connection error. Try again." });
    }
    setLoading(false);
  }

  async function submitManual(e: React.FormEvent) {
    e.preventDefault();
    if (!manualCode.trim()) return;
    await processCode(manualCode);
  }

  return (
    <div className="p-4 sm:p-6 max-w-lg mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-display font-800 text-2xl sm:text-3xl text-white mb-1">QR Scanner</h1>
        <p className="text-zinc-500 text-sm">Scan attendee tickets to check them in.</p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 p-1 rounded-xl bg-void-800 border border-white/5">
        {(["scan", "manual"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={cn(
              "flex-1 py-2 rounded-lg text-sm font-medium capitalize transition-all",
              tab === t ? "bg-flame-500 text-void-900" : "text-zinc-400 hover:text-white"
            )}>
            {t === "scan" ? "📷 Camera" : "⌨️ Manual"}
          </button>
        ))}
      </div>

      {/* Result card */}
      {result && (
        <div className={cn(
          "rounded-2xl p-5 border",
          result.success
            ? "bg-emerald-500/10 border-emerald-500/30"
            : result.message.includes("already")
            ? "bg-amber-500/10 border-amber-500/30"
            : "bg-red-500/10 border-red-500/30"
        )}>
          <div className="flex items-start gap-3">
            {result.success ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400 flex-shrink-0 mt-0.5" />
            ) : result.message.includes("already") ? (
              <AlertCircle className="w-6 h-6 text-amber-400 flex-shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-6 h-6 text-red-400 flex-shrink-0 mt-0.5" />
            )}
            <div>
              <div className={cn(
                "font-display font-700 text-base",
                result.success ? "text-emerald-300"
                  : result.message.includes("already") ? "text-amber-300"
                  : "text-red-300"
              )}>
                {result.success ? "✓ Checked in!" : result.message.includes("already") ? "Already checked in" : "Invalid ticket"}
              </div>
              {result.attendee && (
                <div className="mt-2 text-sm text-zinc-300 space-y-0.5">
                  <div className="font-medium">{result.attendee.name}</div>
                  <div className="text-zinc-500 text-xs">{result.attendee.event_title}</div>
                  <div className="text-zinc-600 text-xs font-mono">{result.attendee.ticket_code}</div>
                </div>
              )}
              {!result.success && (
                <div className="text-sm text-zinc-400 mt-1">{result.message}</div>
              )}
            </div>
          </div>

          <button
            onClick={() => { setResult(null); setManualCode(""); }}
            className="mt-4 w-full py-2 rounded-xl border border-white/10 text-sm text-zinc-300 hover:text-white transition-colors"
          >
            Scan another
          </button>
        </div>
      )}

      {/* Camera scanner */}
      {tab === "scan" && !result && (
        <div className="glass-card p-5 text-center">
          {!scanning ? (
            <>
              <div className="w-20 h-20 rounded-2xl bg-flame-500/10 flex items-center justify-center mx-auto mb-4">
                <Camera className="w-10 h-10 text-flame-500" />
              </div>
              <p className="text-zinc-400 text-sm mb-6">
                Point your camera at an attendee's QR code ticket.
              </p>
              <button onClick={startScanner} className="btn-flame w-full">
                <Camera className="w-4 h-4" />
                Start camera
              </button>
            </>
          ) : (
            <>
              <div id="qr-reader" ref={scannerRef} className="w-full" />
              <button onClick={stopScanner} className="mt-4 w-full py-2 rounded-xl border border-white/10 text-sm text-zinc-400 hover:text-white">
                Stop scanning
              </button>
            </>
          )}
        </div>
      )}

      {/* Manual entry */}
      {tab === "manual" && !result && (
        <form onSubmit={submitManual} className="glass-card p-5 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-flame-500/10 flex items-center justify-center mx-auto mb-2">
            <QrCode className="w-7 h-7 text-flame-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2 text-center">Ticket code</label>
            <input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              placeholder="ABCD1234"
              className="input-dark text-center font-mono text-xl tracking-widest uppercase"
              maxLength={10}
              autoFocus
            />
          </div>
          <button type="submit" disabled={loading || !manualCode.trim()} className="btn-flame w-full">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Check in"}
          </button>
        </form>
      )}

      {/* Tips */}
      <div className="text-xs text-zinc-600 space-y-1">
        <p>• Each ticket can only be scanned once</p>
        <p>• Works without internet if Supabase is cached</p>
        <p>• Yellow = already scanned · Red = invalid · Green = success</p>
      </div>
    </div>
  );
}
