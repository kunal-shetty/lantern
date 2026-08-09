# 🪔 Lantern — Event Platform

> **Light up your next event.** A mobile-first platform for workshops, meetups, webinars, and bootcamps with UPI payments, waitlists, QR tickets, and AI-powered organizer tools. Built for India.

---

## Stack

| Layer | Tech |
|-------|------|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Auth + DB | Supabase (Postgres + RLS) |
| Storage | Supabase Storage |
| Payments | Razorpay Payment Links |
| Email | Resend |
| AI | Groq (llama-3.3-70b-versatile) |
| QR | qrcode + html5-qrcode |
| PDF | pdf-lib |
| Charts | Recharts |

---

## Features

### Organizer
- Create offline / online / hybrid events from mobile
- Open registration, approval-required waitlists, or invite-only
- Razorpay UPI payment links (auto-created per attendee)
- QR ticket generation + email delivery
- Approve/reject applicants with AI fit scoring
- QR scanner for check-in
- Certificate PDF generation + email
- Automated reminders (24h / 2h / 15min)
- Analytics dashboard (revenue, attendance, funnel)
- AI event copy generator (Groq)

### Attendee
- Register or apply without creating an account
- Pay via UPI / card through Razorpay
- QR ticket delivered by email
- Online event join room with countdown
- Add to Google Calendar
- Download certificate post-event

---

## Pricing Tiers

| Plan | Price | Events | Attendees/event | AI Features |
|------|-------|--------|-----------------|-------------|
| Lite | Free | 1 | 25 | ❌ |
| Pro | ₹299/mo | Unlimited | 100 | ❌ |
| Quantum | ₹999/mo | Unlimited | Unlimited | ✅ |
| Apex | ₹2299/mo | Unlimited | Unlimited | ✅ + Custom branding |

---

## Setup

### 1. Clone and install

```bash
git clone <repo>
cd lantern
npm install
```

### 2. Configure environment

```bash
cp .env.local.example .env.local
```

Fill in all values in `.env.local`.

### 3. Set up Supabase

1. Create a new project at [supabase.com](https://supabase.com)
2. Run `schema.sql` in the Supabase SQL editor (Dashboard → SQL Editor → New query)
3. Create storage buckets in Dashboard → Storage:
   - `event-posters` (public)
   - `certificates` (public)
   - `avatars` (public)
4. Copy your project URL and keys to `.env.local`

### 4. Set up Razorpay

1. Create an account at [razorpay.com](https://razorpay.com)
2. Go to Settings → API Keys → Generate key pair
3. Go to Settings → Webhooks → Add webhook:
   - URL: `https://your-domain.com/api/payments/webhook`
   - Events: `payment_link.paid`, `payment_link.cancelled`, `payment_link.expired`
4. Copy Key ID, Key Secret, and Webhook Secret to `.env.local`

### 5. Set up Groq

1. Sign up at [console.groq.com](https://console.groq.com)
2. Create an API key
3. Add to `.env.local` as `GROQ_API_KEY`

### 6. Set up Resend

1. Sign up at [resend.com](https://resend.com)
2. Add and verify your domain (e.g. `uselantern.in`)
3. Create an API key
4. Update the `FROM` constant in `src/lib/email.ts` with your verified email

### 7. Run locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx                    # Landing page
│   ├── (auth)/login/               # Email OTP login
│   ├── (dashboard)/                # Organizer app (auth protected)
│   │   ├── dashboard/              # Stats overview
│   │   ├── events/                 # Event list + create + detail
│   │   ├── analytics/              # Analytics dashboard
│   │   ├── scan/                   # QR scanner
│   │   └── settings/               # Profile + plan
│   ├── event/[slug]/               # Public event page (attendee view)
│   ├── ticket/[code]/              # QR ticket viewer
│   └── api/
│       ├── events/                 # Event CRUD
│       ├── public/events/[slug]/   # Registration + apply
│       ├── attendees/[id]/         # Approve / reject
│       ├── payments/webhook/       # Razorpay webhook
│       ├── tickets/[code]/         # Ticket lookup
│       ├── checkin/                # QR check-in
│       ├── certificates/send/      # PDF certificate generation
│       └── ai/                     # AI generation (Groq)
├── lib/
│   ├── supabase.ts                 # Browser client
│   ├── supabase-server.ts          # Server client + admin
│   ├── razorpay.ts                 # Payment link creation
│   ├── groq.ts                     # AI functions
│   ├── email.ts                    # Transactional emails (Resend)
│   └── utils.ts                    # Shared utilities
└── types/index.ts                  # TypeScript types
```

---

## Deployment

### Vercel (recommended)

```bash
npm install -g vercel
vercel deploy
```

Add all environment variables in Vercel Dashboard → Project → Settings → Environment Variables.

**Important:** Set `NEXT_PUBLIC_APP_URL` to your production URL before deploying.

---

## Webhook Setup (Production)

After deploying, update your Razorpay webhook URL to:
```
https://your-domain.vercel.app/api/payments/webhook
```

---

## Phase 2 Roadmap

- WhatsApp Business API automation
- Waitlist auto-promotion on cancellations
- Referral links with attribution
- Repeat attendee CRM
- Native iOS / Android apps
- Public event discovery marketplace
- Sponsor management
- Hackathons + project submissions
- Team collaboration

---

Built with ❤️ for Indian creators and communities. 🇮🇳
