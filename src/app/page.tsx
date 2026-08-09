"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  Zap, CheckCircle2, ArrowRight, QrCode, Users, BarChart3,
  Sparkles, Globe, MapPin, Calendar, Shield, Bell, Award,
  ChevronRight, Star, Menu, X, Flame
} from "lucide-react";

// ── Pricing data ────────────────────────────────────────────
const PLANS = [
  {
    name: "Lite",
    price: "Free",
    sub: "forever",
    color: "from-zinc-600 to-zinc-500",
    glow: "rgba(113,113,122,0.2)",
    features: [
      "1 event lifetime",
      "Up to 25 attendees",
      "UPI & card payments",
      "QR ticket generation",
      "Email confirmation",
      "Basic analytics",
    ],
    cta: "Start for free",
    popular: false,
  },
  {
    name: "Pro",
    price: "₹299",
    sub: "/ month",
    color: "from-flame-500 to-ember-400",
    glow: "rgba(255,107,43,0.25)",
    features: [
      "Unlimited events",
      "Up to 100 attendees/event",
      "Everything in Lite",
      "Waitlist & approvals",
      "Automated reminders",
      "Certificate generation",
      "WhatsApp share links",
    ],
    cta: "Get Pro",
    popular: true,
  },
  {
    name: "Quantum",
    price: "₹999",
    sub: "/ month",
    color: "from-violet-500 to-purple-400",
    glow: "rgba(139,92,246,0.25)",
    features: [
      "Unlimited attendees",
      "Everything in Pro",
      "AI event copy generator",
      "AI application scoring",
      "AI reminder writer",
      "Advanced analytics",
      "Custom event slug",
    ],
    cta: "Go Quantum",
    popular: false,
  },
  {
    name: "Apex",
    price: "₹2299",
    sub: "/ month",
    color: "from-amber-400 to-yellow-300",
    glow: "rgba(251,191,36,0.25)",
    features: [
      "Everything in Quantum",
      "Custom branding & domain",
      "Priority support",
      "Dedicated onboarding",
      "Bulk attendee import",
      "Sponsor management",
      "Early access to features",
    ],
    cta: "Go Apex",
    popular: false,
  },
];

// ── Feature cards ─────────────────────────────────────────────
const FEATURES = [
  {
    icon: Zap,
    title: "Live in 60 seconds",
    desc: "Create a full event page with payments from your phone. No laptop required.",
    color: "#FFD166",
  },
  {
    icon: Users,
    title: "Waitlists & approvals",
    desc: "Curate your audience. Approve attendees one by one or in bulk — like Luma, but with UPI.",
    color: "#FF6B2B",
  },
  {
    icon: QrCode,
    title: "QR check-in",
    desc: "Scan tickets at the door. Works offline. Duplicate prevention built in.",
    color: "#60a5fa",
  },
  {
    icon: Globe,
    title: "Online & offline & hybrid",
    desc: "Run a Zoom webinar, in-person workshop, or both — all in one flow.",
    color: "#34d399",
  },
  {
    icon: Bell,
    title: "Automated reminders",
    desc: "24h, 2h, 15min before — email and WhatsApp links sent automatically.",
    color: "#a78bfa",
  },
  {
    icon: Sparkles,
    title: "AI-powered tools",
    desc: "Generate event copy, score applications, write follow-ups — powered by Groq.",
    color: "#f472b6",
  },
  {
    icon: Award,
    title: "Certificates",
    desc: "Auto-generate and email PDF certificates to every attendee post-event.",
    color: "#fbbf24",
  },
  {
    icon: BarChart3,
    title: "Real-time analytics",
    desc: "Page views, registrations, revenue, attendance rate — all in one dashboard.",
    color: "#FF6B2B",
  },
];

// ── How it works ──────────────────────────────────────────────
const HOW = [
  { n: "01", title: "Create your event", desc: "Set title, date, price, capacity. Upload a poster. Pick online, offline, or hybrid." },
  { n: "02", title: "Share the link", desc: "Get a beautiful public event page at lantern.in/event/your-event. Share on WhatsApp, Instagram, LinkedIn." },
  { n: "03", title: "Collect payments", desc: "Attendees pay via UPI, card, or net banking through Razorpay. Money goes directly to you." },
  { n: "04", title: "Host & check in", desc: "Scan QR codes at the door or share the Zoom link. Get real-time attendance and revenue stats." },
];

// ── Testimonials ──────────────────────────────────────────────
const TESTIMONIALS = [
  { name: "Priya Sharma", role: "React Bootcamp Instructor", text: "I was on 4 tools to run a 30-person workshop. Now it's just Lantern. The UPI payment link generation alone saved me 2 hours.", avatar: "PS" },
  { name: "Arjun Mehta", role: "Community Builder, Mumbai", text: "The waitlist approval flow changed everything. Our meetups feel curated now, not chaotic. Retention went up 40%.", avatar: "AM" },
  { name: "Sneha Kulkarni", role: "Career Coach", text: "The AI event copy generator writes better descriptions than I do. I created and published my webinar in 8 minutes flat.", avatar: "SK" },
];

// ── Component ─────────────────────────────────────────────────
export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-void-900 overflow-x-hidden">
      {/* ── NAV ──────────────────────────────────────────────── */}
      <nav
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-void-900/90 backdrop-blur-xl border-b border-white/5"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-flame-gradient flex items-center justify-center shadow-flame">
              <Flame className="w-4 h-4 text-void-900" />
            </div>
            <span className="font-display font-800 text-xl text-white tracking-tight">Lantern</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-8">
            {[
              ["Features", "#features"],
              ["How it works", "#how-it-works"],
              ["Pricing", "#pricing"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="text-sm text-zinc-400 hover:text-white transition-colors"
              >
                {label}
              </a>
            ))}
          </div>

          {/* CTA */}
          <div className="hidden md:flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm text-zinc-400 hover:text-white transition-colors px-4 py-2"
            >
              Sign in
            </Link>
            <Link href="/login" className="btn-flame text-sm py-2 px-5">
              Start free <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 text-zinc-400"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-void-800 border-t border-white/5 px-4 py-4 space-y-2">
            {[
              ["Features", "#features"],
              ["How it works", "#how-it-works"],
              ["Pricing", "#pricing"],
            ].map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="block py-2.5 text-zinc-300"
                onClick={() => setMobileMenuOpen(false)}
              >
                {label}
              </a>
            ))}
            <div className="pt-3 border-t border-white/5 space-y-2">
              <Link href="/login" className="block text-center py-2.5 text-zinc-300">
                Sign in
              </Link>
              <Link href="/login" className="btn-flame w-full justify-center text-sm">
                Start free
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center px-4 pt-24 pb-16 overflow-hidden">
        {/* Background glow */}
        <div
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full pointer-events-none"
          style={{ background: "radial-gradient(circle, rgba(255,107,43,0.12) 0%, transparent 70%)" }}
        />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
            backgroundSize: "48px 48px",
          }}
        />

        {/* Badge */}
        <div className="relative mb-6 inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium border"
          style={{ background: "rgba(255,107,43,0.1)", borderColor: "rgba(255,107,43,0.25)", color: "#FF6B2B" }}>
          <Sparkles className="w-3 h-3" />
          AI-powered event platform for India
        </div>

        {/* Headline */}
        <h1 className="relative font-display text-center max-w-4xl mx-auto leading-[1.1] mb-6"
          style={{ fontSize: "clamp(2.5rem, 7vw, 5.5rem)", fontWeight: 800 }}>
          <span className="text-white">Light up your</span>
          <br />
          <span className="text-gradient-flame">next event</span>
        </h1>

        {/* Subheadline */}
        <p className="relative text-center text-zinc-400 max-w-xl mx-auto mb-10 leading-relaxed"
          style={{ fontSize: "clamp(1rem, 2.5vw, 1.2rem)" }}>
          Workshops, meetups, webinars, and bootcamps — with UPI payments, waitlists,
          QR tickets, and AI tools. Go from idea to live event in{" "}
          <span className="text-white font-medium">under 5 minutes.</span>
        </p>

        {/* CTAs */}
        <div className="relative flex flex-col sm:flex-row items-center gap-4 mb-16">
          <Link href="/login" className="btn-flame text-base px-8 py-3.5">
            Create your first event
            <ArrowRight className="w-5 h-5" />
          </Link>
          <a
            href="#how-it-works"
            className="flex items-center gap-2 text-zinc-400 hover:text-white transition-colors text-sm font-medium"
          >
            See how it works
            <ChevronRight className="w-4 h-4" />
          </a>
        </div>

        {/* Social proof */}
        <div className="relative flex flex-wrap justify-center gap-6 text-sm text-zinc-500">
          {["No spreadsheets", "UPI native", "WhatsApp-first", "Mobile-first"].map((tag) => (
            <div key={tag} className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-flame-500" />
              <span>{tag}</span>
            </div>
          ))}
        </div>

        {/* Hero visual — dashboard preview mockup */}
        <div className="relative mt-20 w-full max-w-5xl mx-auto">
          <div
            className="relative rounded-2xl border overflow-hidden"
            style={{
              background: "#141420",
              borderColor: "rgba(255,107,43,0.2)",
              boxShadow: "0 0 80px rgba(255,107,43,0.1), 0 0 0 1px rgba(255,107,43,0.1)",
            }}
          >
            {/* Fake browser chrome */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
              <div className="w-3 h-3 rounded-full bg-red-500/70" />
              <div className="w-3 h-3 rounded-full bg-amber-500/70" />
              <div className="w-3 h-3 rounded-full bg-green-500/70" />
              <div className="ml-4 flex-1 bg-void-900 rounded-md px-3 py-1 text-xs text-zinc-500">
                uselantern.in/dashboard
              </div>
            </div>

            {/* Dashboard preview */}
            <div className="p-6 grid grid-cols-12 gap-4">
              {/* Sidebar */}
              <div className="hidden lg:flex col-span-2 flex-col gap-2">
                {["Dashboard", "Events", "Scan", "Analytics", "Settings"].map((item, i) => (
                  <div
                    key={item}
                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                      i === 0
                        ? "text-flame-500 bg-flame-500/10"
                        : "text-zinc-500"
                    }`}
                  >
                    {item}
                  </div>
                ))}
              </div>

              {/* Main content */}
              <div className="col-span-12 lg:col-span-10 space-y-4">
                {/* Stats row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Revenue", value: "₹24,800", color: "#FF6B2B" },
                    { label: "Registered", value: "142", color: "#34d399" },
                    { label: "Checked in", value: "118", color: "#60a5fa" },
                    { label: "Events", value: "6", color: "#a78bfa" },
                  ].map((s) => (
                    <div key={s.label} className="bg-void-900 rounded-xl p-3 border border-white/5">
                      <div className="text-xs text-zinc-500 mb-1">{s.label}</div>
                      <div className="text-lg font-display font-bold" style={{ color: s.color }}>
                        {s.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Event cards */}
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    { title: "React Workshop Mumbai", date: "Sat, 16 Aug 2026", attendees: "42/50", status: "Live", type: "offline" },
                    { title: "System Design Bootcamp", date: "Sun, 24 Aug 2026", attendees: "28/30", status: "Draft", type: "online" },
                  ].map((e) => (
                    <div key={e.title} className="bg-void-900 rounded-xl p-4 border border-white/5">
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-xs px-2 py-0.5 rounded-full"
                          style={{
                            background: e.status === "Live" ? "rgba(52,211,153,0.1)" : "rgba(113,113,122,0.1)",
                            color: e.status === "Live" ? "#34d399" : "#71717a",
                          }}>
                          {e.status}
                        </span>
                        <span className="text-xs text-zinc-600 capitalize">{e.type}</span>
                      </div>
                      <div className="text-sm font-medium text-white mb-1">{e.title}</div>
                      <div className="text-xs text-zinc-500 mb-2">{e.date}</div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-void-700 rounded-full h-1.5">
                          <div className="h-1.5 rounded-full bg-gradient-to-r from-flame-500 to-ember-400"
                            style={{ width: e.attendees.split("/")[0] + "%" }} />
                        </div>
                        <span className="text-xs text-zinc-400">{e.attendees}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom fade */}
          <div className="absolute bottom-0 inset-x-0 h-24 pointer-events-none"
            style={{ background: "linear-gradient(to top, #08080F, transparent)" }} />
        </div>
      </section>

      {/* ── LOGOS / INTEGRATIONS ─────────────────────────────── */}
      <section className="py-12 border-y border-white/5">
        <div className="max-w-6xl mx-auto px-4">
          <p className="text-center text-xs text-zinc-600 uppercase tracking-widest mb-8 font-medium">
            Integrates with the tools you already use
          </p>
          <div className="flex flex-wrap justify-center items-center gap-x-12 gap-y-4">
            {["Razorpay", "UPI", "Zoom", "Google Meet", "WhatsApp", "Resend", "Supabase"].map((tool) => (
              <span key={tool} className="text-zinc-600 font-medium text-sm hover:text-zinc-400 transition-colors">
                {tool}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURES ─────────────────────────────────────────── */}
      <section id="features" className="py-24 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="section-eyebrow mb-3">Features</div>
            <h2 className="font-display font-800 text-3xl md:text-5xl text-white mb-4">
              Everything you need to run events
            </h2>
            <p className="text-zinc-400 max-w-xl mx-auto">
              Replace Canva + Google Forms + Razorpay links + Excel + WhatsApp with one platform.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="glass-card glow-border p-5 group">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: `${f.color}18` }}
                >
                  <f.icon className="w-5 h-5" style={{ color: f.color }} />
                </div>
                <h3 className="font-display font-700 text-white mb-2 text-sm">{f.title}</h3>
                <p className="text-zinc-500 text-xs leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 px-4 border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="section-eyebrow mb-3">How it works</div>
            <h2 className="font-display font-800 text-3xl md:text-5xl text-white">
              Idea → live event in 4 steps
            </h2>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {HOW.map((step, i) => (
              <div key={step.n} className="relative">
                {i < HOW.length - 1 && (
                  <div className="hidden md:block absolute top-6 left-full w-full h-px z-0"
                    style={{ background: "linear-gradient(90deg, rgba(255,107,43,0.3), transparent)" }} />
                )}
                <div className="relative z-10">
                  <div className="font-display font-800 text-5xl mb-4 text-gradient-flame opacity-60">
                    {step.n}
                  </div>
                  <h3 className="font-display font-700 text-white text-lg mb-2">{step.title}</h3>
                  <p className="text-zinc-500 text-sm leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TESTIMONIALS ─────────────────────────────────────── */}
      <section className="py-24 px-4 border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <div className="section-eyebrow mb-3">What organizers say</div>
            <h2 className="font-display font-800 text-3xl md:text-4xl text-white">
              Loved by creators across India
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="glass-card p-6 glow-border">
                <div className="flex mb-3">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-flame-500 text-flame-500" />
                  ))}
                </div>
                <p className="text-zinc-300 text-sm leading-relaxed mb-5">"{t.text}"</p>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-flame-gradient flex items-center justify-center text-void-900 font-bold text-xs">
                    {t.avatar}
                  </div>
                  <div>
                    <div className="text-white text-sm font-medium">{t.name}</div>
                    <div className="text-zinc-500 text-xs">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ──────────────────────────────────────────── */}
      <section id="pricing" className="py-24 px-4 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <div className="section-eyebrow mb-3">Pricing</div>
            <h2 className="font-display font-800 text-3xl md:text-5xl text-white mb-4">
              Simple, transparent pricing
            </h2>
            <p className="text-zinc-400">
              Start free. Upgrade when you grow. No hidden fees, no transaction cuts.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-2xl p-6 flex flex-col border transition-all duration-300 ${
                  plan.popular
                    ? "border-flame-500/40 shadow-flame"
                    : "border-white/6 hover:border-white/10"
                }`}
                style={{
                  background: plan.popular ? "rgba(255,107,43,0.05)" : "#141420",
                  boxShadow: plan.popular
                    ? `0 0 40px ${plan.glow}`
                    : `0 0 20px rgba(0,0,0,0.2)`,
                }}
              >
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold text-void-900"
                    style={{ background: "linear-gradient(135deg, #FF6B2B, #FFD166)" }}>
                    Most popular
                  </div>
                )}

                {/* Plan name */}
                <div className="mb-4">
                  <div
                    className={`inline-flex px-3 py-1 rounded-lg text-xs font-bold mb-3 bg-gradient-to-r ${plan.color}`}
                    style={{ WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}
                  >
                    {plan.name}
                  </div>
                  <div className="flex items-end gap-1">
                    <span className="font-display font-800 text-4xl text-white">{plan.price}</span>
                    {plan.sub && <span className="text-zinc-500 text-sm mb-1">{plan.sub}</span>}
                  </div>
                </div>

                {/* Features */}
                <ul className="space-y-2.5 flex-1 mb-6">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-zinc-300">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0 text-flame-500" />
                      {f}
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                <Link
                  href="/login"
                  className={`w-full text-center py-3 rounded-xl text-sm font-bold transition-all duration-200 ${
                    plan.popular
                      ? "btn-flame"
                      : "border border-white/10 text-zinc-300 hover:text-white hover:border-white/20"
                  }`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>

          <p className="text-center text-zinc-600 text-sm mt-8">
            All plans include UPI/card payments via Razorpay. No transaction fee charged by Lantern.
          </p>
        </div>
      </section>

      {/* ── FINAL CTA ────────────────────────────────────────── */}
      <section className="py-24 px-4 border-t border-white/5">
        <div className="max-w-2xl mx-auto text-center">
          <div
            className="relative rounded-3xl p-12 border overflow-hidden"
            style={{
              background: "linear-gradient(135deg, rgba(255,107,43,0.1), rgba(255,209,102,0.05))",
              borderColor: "rgba(255,107,43,0.2)",
            }}
          >
            {/* Glow */}
            <div className="absolute inset-0 pointer-events-none"
              style={{ background: "radial-gradient(ellipse at center, rgba(255,107,43,0.1), transparent 70%)" }} />

            <div className="relative">
              <div className="w-16 h-16 rounded-2xl bg-flame-gradient mx-auto mb-6 flex items-center justify-center shadow-flame-lg">
                <Flame className="w-8 h-8 text-void-900" />
              </div>

              <h2 className="font-display font-800 text-4xl text-white mb-4">
                Ready to light it up?
              </h2>
              <p className="text-zinc-400 mb-8 leading-relaxed">
                Join hundreds of creators, coaches, and community builders running events on Lantern.
                Start for free, no credit card required.
              </p>

              <Link href="/login" className="btn-flame text-base px-10 py-4">
                Create your first event
                <ArrowRight className="w-5 h-5" />
              </Link>

              <p className="text-zinc-600 text-sm mt-4">
                Free forever · No credit card required
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────── */}
      <footer className="py-12 px-4 border-t border-white/5">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start gap-8">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-flame-gradient flex items-center justify-center">
                  <Flame className="w-3.5 h-3.5 text-void-900" />
                </div>
                <span className="font-display font-800 text-white">Lantern</span>
              </div>
              <p className="text-zinc-600 text-sm max-w-xs leading-relaxed">
                The event platform built for Indian creators, coaches, and communities.
              </p>
            </div>

            {/* Links */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-12 gap-y-4 text-sm text-zinc-500">
              {[
                ["Product", ["Features", "Pricing", "Changelog"]],
                ["Company", ["About", "Blog", "Careers"]],
                ["Legal", ["Privacy", "Terms", "Cookies"]],
              ].map(([heading, links]) => (
                <div key={heading as string}>
                  <div className="text-zinc-300 font-medium mb-3">{heading as string}</div>
                  {(links as string[]).map((l) => (
                    <div key={l} className="mb-2">
                      <a href="#" className="hover:text-zinc-300 transition-colors">
                        {l}
                      </a>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/5 flex flex-col sm:flex-row justify-between items-center gap-4 text-zinc-600 text-xs">
            <span>© 2026 Lantern. Built in India 🇮🇳</span>
            <span>Made with ❤️ for Indian creators</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
