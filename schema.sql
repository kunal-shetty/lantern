-- ============================================================
-- LANTERN — Full Database Schema
-- Platform: Supabase / PostgreSQL
-- Version: Phase 1 MVP
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLE: profiles
-- Extends Supabase auth.users. One row per authenticated user.
-- ============================================================
CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT,
  email         TEXT UNIQUE NOT NULL,
  avatar_url    TEXT,
  phone         TEXT,
  bio           TEXT,
  -- Subscription plan
  plan          TEXT NOT NULL DEFAULT 'lite'
                  CHECK (plan IN ('lite', 'pro', 'quantum', 'apex')),
  plan_expires_at TIMESTAMPTZ,
  -- Razorpay connected account (for payouts)
  razorpay_contact_id  TEXT,
  razorpay_account_id  TEXT,
  -- Onboarding
  onboarding_completed BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE profiles IS 'Organizer profiles linked to Supabase auth users.';

-- ============================================================
-- TABLE: events
-- Core event entity. Supports offline / online / hybrid.
-- ============================================================
CREATE TABLE events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT,
  -- Event type: offline requires venue, online requires meeting_url
  event_type      TEXT NOT NULL DEFAULT 'offline'
                    CHECK (event_type IN ('offline', 'online', 'hybrid')),
  -- Venue (offline / hybrid)
  venue_name      TEXT,
  venue_address   TEXT,
  venue_lat       NUMERIC(9,6),
  venue_lng       NUMERIC(9,6),
  -- Online (online / hybrid)
  meeting_url     TEXT,
  meeting_platform TEXT CHECK (meeting_platform IN ('zoom','meet','teams','other')),
  -- Scheduling
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ NOT NULL,
  timezone        TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  -- Ticketing
  ticket_price    NUMERIC(10, 2) NOT NULL DEFAULT 0,
  capacity        INTEGER NOT NULL DEFAULT 50,
  -- Registration control
  approval_required BOOLEAN NOT NULL DEFAULT FALSE,
  invite_only       BOOLEAN NOT NULL DEFAULT FALSE,
  -- Metadata
  poster_url      TEXT,
  tags            TEXT[],
  organizer_name  TEXT,
  organizer_contact TEXT,
  -- AI-generated content
  ai_description  TEXT,
  ai_agenda       TEXT,
  ai_outcomes     TEXT[],
  -- Lifecycle
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  published_at    TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT end_after_start CHECK (end_time > start_time),
  CONSTRAINT valid_capacity CHECK (capacity > 0)
);

COMMENT ON TABLE events IS 'Events created by organizers. Supports offline, online, and hybrid formats.';
COMMENT ON COLUMN events.slug IS 'URL-safe unique identifier. E.g. react-workshop-mumbai-aug-2026';
COMMENT ON COLUMN events.approval_required IS 'When TRUE, attendees enter a waitlist and must be approved before payment.';
COMMENT ON COLUMN events.invite_only IS 'When TRUE, only pre-invited email addresses can register.';

-- ============================================================
-- TABLE: attendees
-- One row per person per event. Tracks full lifecycle.
-- ============================================================
CREATE TABLE attendees (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  -- Contact info
  name              TEXT NOT NULL,
  email             TEXT NOT NULL,
  phone             TEXT,
  -- Application (approval-required events)
  application_text  TEXT,
  -- Status machine
  -- waitlisted -> approved -> (payment) -> registered -> checked_in
  -- waitlisted -> rejected
  -- registered -> cancelled
  status            TEXT NOT NULL DEFAULT 'waitlisted'
                      CHECK (status IN (
                        'waitlisted',
                        'approved',
                        'rejected',
                        'registered',
                        'checked_in',
                        'cancelled'
                      )),
  -- Ticket
  ticket_code       TEXT UNIQUE,
  -- Payment
  payment_id        TEXT,
  payment_link_id   TEXT,
  payment_link_url  TEXT,
  payment_status    TEXT NOT NULL DEFAULT 'pending'
                      CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  payment_amount    NUMERIC(10, 2),
  payment_paid_at   TIMESTAMPTZ,
  -- Organizer metadata
  organizer_note    TEXT,
  -- AI-assisted scoring
  ai_fit_score      NUMERIC(3, 1) CHECK (ai_fit_score >= 0 AND ai_fit_score <= 10),
  ai_fit_summary    TEXT,
  -- Lifecycle timestamps
  approved_at       TIMESTAMPTZ,
  rejected_at       TIMESTAMPTZ,
  checked_in_at     TIMESTAMPTZ,
  certificate_issued_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, email)
);

COMMENT ON TABLE attendees IS 'Attendee records per event. Tracks registration, payment, check-in, and certificate status.';
COMMENT ON COLUMN attendees.ticket_code IS 'Short unique code used in QR tickets. Auto-generated on registration.';
COMMENT ON COLUMN attendees.ai_fit_score IS 'AI-generated score 0-10 for approval-required events. Organizer always decides.';

-- ============================================================
-- TABLE: tickets
-- QR ticket records, issued after payment confirmation.
-- ============================================================
CREATE TABLE tickets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attendee_id   UUID NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_code   TEXT NOT NULL UNIQUE,
  -- Signed payload encoded in QR
  qr_token      TEXT NOT NULL,
  issued_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  emailed_at    TIMESTAMPTZ,
  downloaded_at TIMESTAMPTZ
);

COMMENT ON TABLE tickets IS 'QR tickets issued to registered attendees. One ticket per attendee per event.';

-- ============================================================
-- TABLE: certificates
-- Post-event certificates generated per attendee.
-- ============================================================
CREATE TABLE certificates (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attendee_id       UUID NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  certificate_url   TEXT,
  certificate_code  TEXT UNIQUE DEFAULT encode(gen_random_bytes(8), 'hex'),
  issued_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  emailed_at        TIMESTAMPTZ,
  downloaded_at     TIMESTAMPTZ,
  UNIQUE (attendee_id, event_id)
);

COMMENT ON TABLE certificates IS 'PDF certificates generated after event completion.';

-- ============================================================
-- TABLE: reminders
-- Scheduled email/WhatsApp reminders per event.
-- ============================================================
CREATE TABLE reminders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  reminder_type   TEXT NOT NULL
                    CHECK (reminder_type IN ('24h', '2h', '15min', 'custom', 'followup')),
  channel         TEXT NOT NULL
                    CHECK (channel IN ('email', 'whatsapp')),
  subject         TEXT,
  body            TEXT,
  scheduled_at    TIMESTAMPTZ NOT NULL,
  sent_at         TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE reminders IS 'Scheduled automated reminders. Processed by a background job / cron.';

-- ============================================================
-- TABLE: event_invites
-- Email allowlist for invite-only events.
-- ============================================================
CREATE TABLE event_invites (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at     TIMESTAMPTZ,
  UNIQUE (event_id, email)
);

COMMENT ON TABLE event_invites IS 'Pre-approved email addresses for invite-only events.';

-- ============================================================
-- TABLE: subscriptions
-- Organizer billing and plan management.
-- ============================================================
CREATE TABLE subscriptions (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  plan                      TEXT NOT NULL
                              CHECK (plan IN ('lite', 'pro', 'quantum', 'apex')),
  razorpay_subscription_id  TEXT,
  razorpay_payment_id       TEXT,
  amount                    NUMERIC(10, 2),
  currency                  TEXT NOT NULL DEFAULT 'INR',
  status                    TEXT NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active', 'cancelled', 'expired', 'paused')),
  started_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at                TIMESTAMPTZ,
  cancelled_at              TIMESTAMPTZ,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE subscriptions IS 'Organizer subscription records. One active row per user at most.';

-- ============================================================
-- TABLE: analytics_events
-- Lightweight event telemetry for organizer dashboards.
-- No PII stored — IP is hashed.
-- ============================================================
CREATE TABLE analytics_events (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  event_type  TEXT NOT NULL
                CHECK (event_type IN (
                  'page_view',
                  'register_click',
                  'apply_click',
                  'payment_start',
                  'payment_success',
                  'ticket_download',
                  'join_click',
                  'qr_scan'
                )),
  session_id  TEXT,
  ip_hash     TEXT,
  referrer    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE analytics_events IS 'Funnel analytics per event. IP is hashed for privacy compliance.';

-- ============================================================
-- INDEXES — Performance
-- ============================================================
CREATE INDEX idx_events_user_id         ON events(user_id);
CREATE INDEX idx_events_slug            ON events(slug);
CREATE INDEX idx_events_status          ON events(status);
CREATE INDEX idx_events_start_time      ON events(start_time);
CREATE INDEX idx_attendees_event_id     ON attendees(event_id);
CREATE INDEX idx_attendees_email        ON attendees(email);
CREATE INDEX idx_attendees_ticket_code  ON attendees(ticket_code);
CREATE INDEX idx_attendees_status       ON attendees(status);
CREATE INDEX idx_tickets_ticket_code    ON tickets(ticket_code);
CREATE INDEX idx_tickets_event_id       ON tickets(event_id);
CREATE INDEX idx_analytics_event_id     ON analytics_events(event_id);
CREATE INDEX idx_analytics_type         ON analytics_events(event_type);
CREATE INDEX idx_reminders_scheduled    ON reminders(scheduled_at) WHERE status = 'pending';
CREATE INDEX idx_subscriptions_user_id  ON subscriptions(user_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE events           ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendees        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets          ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates     ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders        ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_invites    ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "profiles: select own"  ON profiles FOR SELECT  USING (auth.uid() = id);
CREATE POLICY "profiles: insert own"  ON profiles FOR INSERT  WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles: update own"  ON profiles FOR UPDATE  USING (auth.uid() = id);

-- events
CREATE POLICY "events: organizer full access" ON events FOR ALL    USING (auth.uid() = user_id);
CREATE POLICY "events: public select published" ON events FOR SELECT USING (status = 'published');

-- attendees
CREATE POLICY "attendees: organizer full access" ON attendees FOR ALL
  USING (EXISTS (
    SELECT 1 FROM events WHERE events.id = attendees.event_id AND events.user_id = auth.uid()
  ));
CREATE POLICY "attendees: public insert" ON attendees FOR INSERT WITH CHECK (true);
CREATE POLICY "attendees: public select own ticket" ON attendees FOR SELECT USING (true);

-- tickets
CREATE POLICY "tickets: public select"  ON tickets FOR SELECT  USING (true);
CREATE POLICY "tickets: system insert"  ON tickets FOR INSERT  WITH CHECK (true);
CREATE POLICY "tickets: system update"  ON tickets FOR UPDATE  USING (true);

-- certificates
CREATE POLICY "certificates: organizer insert" ON certificates FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM events WHERE events.id = certificates.event_id AND events.user_id = auth.uid()
  ));
CREATE POLICY "certificates: public select" ON certificates FOR SELECT USING (true);

-- reminders
CREATE POLICY "reminders: organizer full access" ON reminders FOR ALL
  USING (EXISTS (
    SELECT 1 FROM events WHERE events.id = reminders.event_id AND events.user_id = auth.uid()
  ));

-- event_invites
CREATE POLICY "event_invites: organizer manage" ON event_invites FOR ALL
  USING (EXISTS (
    SELECT 1 FROM events WHERE events.id = event_invites.event_id AND events.user_id = auth.uid()
  ));
CREATE POLICY "event_invites: public select" ON event_invites FOR SELECT USING (true);

-- subscriptions
CREATE POLICY "subscriptions: user owns"   ON subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "subscriptions: user insert" ON subscriptions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- analytics
CREATE POLICY "analytics: public insert"      ON analytics_events FOR INSERT WITH CHECK (true);
CREATE POLICY "analytics: organizer select"   ON analytics_events FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM events WHERE events.id = analytics_events.event_id AND events.user_id = auth.uid()
  ));

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

-- Auto-create profile after signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, email, name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Auto-update updated_at timestamps
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at  BEFORE UPDATE ON profiles  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_events_updated_at    BEFORE UPDATE ON events    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_attendees_updated_at BEFORE UPDATE ON attendees FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Auto-generate unique slug from title
CREATE OR REPLACE FUNCTION generate_slug(title TEXT)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  base_slug := lower(regexp_replace(trim(title), '[^a-zA-Z0-9\s]', '', 'g'));
  base_slug := regexp_replace(base_slug, '\s+', '-', 'g');
  base_slug := left(base_slug, 60);
  final_slug := base_slug;

  WHILE EXISTS (SELECT 1 FROM events WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;

  RETURN final_slug;
END;
$$;

-- Auto-set slug on event insert if not provided
CREATE OR REPLACE FUNCTION set_event_slug()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    NEW.slug := generate_slug(NEW.title);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_event_slug
  BEFORE INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION set_event_slug();

-- Auto-generate ticket_code on attendee status -> registered
CREATE OR REPLACE FUNCTION generate_ticket_code(len INTEGER DEFAULT 8)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code  TEXT := '';
  i     INTEGER;
BEGIN
  FOR i IN 1..len LOOP
    code := code || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN code;
END;
$$;

CREATE OR REPLACE FUNCTION auto_assign_ticket_code()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  new_code TEXT;
BEGIN
  IF NEW.status = 'registered' AND (OLD.status IS NULL OR OLD.status <> 'registered') THEN
    LOOP
      new_code := generate_ticket_code(8);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM attendees WHERE ticket_code = new_code);
    END LOOP;
    NEW.ticket_code := new_code;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_attendee_ticket_code
  BEFORE INSERT OR UPDATE ON attendees
  FOR EACH ROW EXECUTE FUNCTION auto_assign_ticket_code();

-- ============================================================
-- VIEW: plan_limits
-- Reference table for plan enforcement in application code.
-- ============================================================
CREATE OR REPLACE VIEW plan_limits AS
SELECT
  'lite'    AS plan,
  1         AS max_events,               -- total events ever, not concurrent
  25        AS max_attendees_per_event,
  FALSE     AS unlimited_events,
  FALSE     AS unlimited_attendees,
  FALSE     AS ai_features,
  FALSE     AS priority_support,
  FALSE     AS custom_branding,
  FALSE     AS advanced_analytics,
  0         AS price_monthly_inr
UNION ALL SELECT 'pro',    NULL, 100,   TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, 299
UNION ALL SELECT 'quantum', NULL, NULL,  TRUE, TRUE,  TRUE,  FALSE, FALSE, TRUE,  999
UNION ALL SELECT 'apex',    NULL, NULL,  TRUE, TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  2299;

COMMENT ON VIEW plan_limits IS 'Static plan configuration used by application layer to enforce limits.';

-- ============================================================
-- VIEW: event_stats
-- Aggregated per-event metrics for organizer dashboards.
-- ============================================================
CREATE OR REPLACE VIEW event_stats AS
SELECT
  e.id                                                       AS event_id,
  e.title,
  e.status,
  e.capacity,
  COUNT(a.id)                                                AS total_applications,
  COUNT(a.id) FILTER (WHERE a.status = 'waitlisted')         AS waitlisted_count,
  COUNT(a.id) FILTER (WHERE a.status = 'approved')           AS approved_count,
  COUNT(a.id) FILTER (WHERE a.status = 'rejected')           AS rejected_count,
  COUNT(a.id) FILTER (WHERE a.status = 'registered')         AS registered_count,
  COUNT(a.id) FILTER (WHERE a.status = 'checked_in')         AS checked_in_count,
  COUNT(a.id) FILTER (WHERE a.payment_status = 'paid')       AS paid_count,
  COALESCE(SUM(a.payment_amount) FILTER
    (WHERE a.payment_status = 'paid'), 0)                    AS total_revenue,
  ROUND(
    COUNT(a.id) FILTER (WHERE a.status = 'checked_in')::NUMERIC /
    NULLIF(COUNT(a.id) FILTER (WHERE a.status IN ('registered','checked_in')), 0) * 100, 1
  )                                                          AS attendance_rate_pct
FROM events e
LEFT JOIN attendees a ON a.event_id = e.id
GROUP BY e.id, e.title, e.status, e.capacity;

COMMENT ON VIEW event_stats IS 'Aggregated analytics per event. Used in organizer dashboard.';

-- ============================================================
-- STORAGE BUCKETS  (run in Supabase dashboard or via API)
-- ============================================================
-- INSERT INTO storage.buckets (id, name, public) VALUES ('event-posters', 'event-posters', true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('certificates',  'certificates',  true);
-- INSERT INTO storage.buckets (id, name, public) VALUES ('avatars',       'avatars',       true);

-- Storage RLS (add these after creating buckets)
-- CREATE POLICY "poster upload by owner" ON storage.objects FOR INSERT
--   WITH CHECK (bucket_id = 'event-posters' AND auth.uid()::text = (storage.foldername(name))[1]);
-- CREATE POLICY "poster public read" ON storage.objects FOR SELECT
--   USING (bucket_id = 'event-posters');
