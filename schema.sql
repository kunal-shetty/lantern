-- ============================================================
-- LANTERN — Full Database Schema (v2 — FastAPI backend)
-- Platform: PostgreSQL (Supabase Postgres, direct connection)
--
-- Changes from v1:
--   * auth.users + profiles merged into a single `users` table
--     (JWT auth is issued/verified by FastAPI, not Supabase Auth)
--   * RLS policies dropped — the API connects as the table owner
--     and performs all authorization in application code
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLE: users
-- Organizer accounts. Login via email + password (bcrypt),
-- sessions are JWTs issued by the FastAPI backend.
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email         TEXT UNIQUE NOT NULL,
  hashed_password TEXT NOT NULL,
  name          TEXT,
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

COMMENT ON TABLE users IS 'Organizer accounts. Auth handled by FastAPI with bcrypt + JWT.';

-- ============================================================
-- TABLE: events
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  slug            TEXT NOT NULL UNIQUE,
  description     TEXT,
  event_type      TEXT NOT NULL DEFAULT 'offline'
                    CHECK (event_type IN ('offline', 'online', 'hybrid')),
  venue_name      TEXT,
  venue_address   TEXT,
  venue_lat       NUMERIC(9,6),
  venue_lng       NUMERIC(9,6),
  meeting_url     TEXT,
  meeting_platform TEXT CHECK (meeting_platform IN ('zoom','meet','teams','other')),
  start_time      TIMESTAMPTZ NOT NULL,
  end_time        TIMESTAMPTZ NOT NULL,
  timezone        TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ticket_price    NUMERIC(10, 2) NOT NULL DEFAULT 0,
  capacity        INTEGER NOT NULL DEFAULT 50,
  approval_required BOOLEAN NOT NULL DEFAULT FALSE,
  invite_only       BOOLEAN NOT NULL DEFAULT FALSE,
  poster_url      TEXT,
  tags            TEXT[],
  organizer_name  TEXT,
  organizer_contact TEXT,
  ai_description  TEXT,
  ai_agenda       TEXT,
  ai_outcomes     TEXT[],
  status          TEXT NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  published_at    TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT end_after_start CHECK (end_time > start_time),
  CONSTRAINT valid_capacity CHECK (capacity > 0)
);

-- ============================================================
-- TABLE: attendees
-- ============================================================
CREATE TABLE IF NOT EXISTS attendees (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id          UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  email             TEXT NOT NULL,
  phone             TEXT,
  application_text  TEXT,
  status            TEXT NOT NULL DEFAULT 'waitlisted'
                      CHECK (status IN (
                        'waitlisted','approved','rejected',
                        'registered','checked_in','cancelled'
                      )),
  ticket_code       TEXT UNIQUE,
  payment_id        TEXT,
  payment_link_id   TEXT,
  payment_link_url  TEXT,
  payment_status    TEXT NOT NULL DEFAULT 'pending'
                      CHECK (payment_status IN ('pending','paid','failed','refunded')),
  payment_amount    NUMERIC(10, 2),
  payment_paid_at   TIMESTAMPTZ,
  organizer_note    TEXT,
  ai_fit_score      NUMERIC(3, 1) CHECK (ai_fit_score >= 0 AND ai_fit_score <= 10),
  ai_fit_summary    TEXT,
  approved_at       TIMESTAMPTZ,
  rejected_at       TIMESTAMPTZ,
  checked_in_at     TIMESTAMPTZ,
  certificate_issued_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, email)
);

-- ============================================================
-- TABLES: tickets, certificates, reminders, event_invites, subscriptions
-- ============================================================
CREATE TABLE IF NOT EXISTS tickets (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attendee_id   UUID NOT NULL REFERENCES attendees(id) ON DELETE CASCADE,
  event_id      UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_code   TEXT NOT NULL UNIQUE,
  qr_token      TEXT NOT NULL,
  issued_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  emailed_at    TIMESTAMPTZ,
  downloaded_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS certificates (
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

CREATE TABLE IF NOT EXISTS reminders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id        UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  reminder_type   TEXT NOT NULL CHECK (reminder_type IN ('24h','2h','15min','custom','followup')),
  channel         TEXT NOT NULL CHECK (channel IN ('email','whatsapp')),
  subject         TEXT,
  body            TEXT,
  scheduled_at    TIMESTAMPTZ NOT NULL,
  sent_at         TIMESTAMPTZ,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','sent','failed','skipped')),
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_invites (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at     TIMESTAMPTZ,
  UNIQUE (event_id, email)
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id                        UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan                      TEXT NOT NULL CHECK (plan IN ('lite','pro','quantum','apex')),
  razorpay_subscription_id  TEXT,
  razorpay_payment_id       TEXT,
  amount                    NUMERIC(10, 2),
  currency                  TEXT NOT NULL DEFAULT 'INR',
  status                    TEXT NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active','cancelled','expired','paused')),
  started_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at                TIMESTAMPTZ,
  cancelled_at              TIMESTAMPTZ,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id          BIGSERIAL PRIMARY KEY,
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  event_type  TEXT NOT NULL CHECK (event_type IN (
                'page_view','register_click','apply_click','payment_start',
                'payment_success','ticket_download','join_click','qr_scan'
              )),
  session_id  TEXT,
  ip_hash     TEXT,
  referrer    TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_events_user_id         ON events(user_id);
CREATE INDEX IF NOT EXISTS idx_events_status          ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_start_time      ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_attendees_event_id     ON attendees(event_id);
CREATE INDEX IF NOT EXISTS idx_attendees_email        ON attendees(email);
CREATE INDEX IF NOT EXISTS idx_attendees_status       ON attendees(status);
CREATE INDEX IF NOT EXISTS idx_tickets_ticket_code    ON tickets(ticket_code);
CREATE INDEX IF NOT EXISTS idx_tickets_event_id       ON tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_event_id     ON analytics_events(event_id);
CREATE INDEX IF NOT EXISTS idx_analytics_type         ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_reminders_scheduled    ON reminders(scheduled_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id  ON subscriptions(user_id);

-- ============================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_attendees_updated_at ON attendees;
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

CREATE OR REPLACE FUNCTION set_event_slug()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    NEW.slug := generate_slug(NEW.title);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_event_slug ON events;
CREATE TRIGGER trg_event_slug BEFORE INSERT ON events FOR EACH ROW EXECUTE FUNCTION set_event_slug();

-- Auto-generate ticket_code when attendee moves to 'registered'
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

DROP TRIGGER IF EXISTS trg_attendee_ticket_code ON attendees;
CREATE TRIGGER trg_attendee_ticket_code BEFORE INSERT OR UPDATE ON attendees FOR EACH ROW EXECUTE FUNCTION auto_assign_ticket_code();

-- ============================================================
-- VIEWS: plan_limits, event_stats
-- ============================================================
CREATE OR REPLACE VIEW plan_limits AS
SELECT
  'lite'    AS plan, 1 AS max_events, 25 AS max_attendees_per_event,
  FALSE AS unlimited_events, FALSE AS unlimited_attendees, FALSE AS ai_features,
  FALSE AS priority_support, FALSE AS custom_branding, FALSE AS advanced_analytics,
  0 AS price_monthly_inr
UNION ALL SELECT 'pro',    NULL, 100,   TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, 299
UNION ALL SELECT 'quantum', NULL, NULL,  TRUE, TRUE,  TRUE,  FALSE, FALSE, TRUE,  999
UNION ALL SELECT 'apex',    NULL, NULL,  TRUE, TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  2299;

CREATE OR REPLACE VIEW event_stats AS
SELECT
  e.id AS event_id, e.title, e.status, e.capacity,
  COUNT(a.id) AS total_applications,
  COUNT(a.id) FILTER (WHERE a.status = 'waitlisted') AS waitlisted_count,
  COUNT(a.id) FILTER (WHERE a.status = 'approved')   AS approved_count,
  COUNT(a.id) FILTER (WHERE a.status = 'rejected')   AS rejected_count,
  COUNT(a.id) FILTER (WHERE a.status = 'registered') AS registered_count,
  COUNT(a.id) FILTER (WHERE a.status = 'checked_in') AS checked_in_count,
  COUNT(a.id) FILTER (WHERE a.payment_status = 'paid') AS paid_count,
  COALESCE(SUM(a.payment_amount) FILTER (WHERE a.payment_status = 'paid'), 0) AS total_revenue,
  ROUND(
    COUNT(a.id) FILTER (WHERE a.status = 'checked_in')::NUMERIC /
    NULLIF(COUNT(a.id) FILTER (WHERE a.status IN ('registered','checked_in')), 0) * 100, 1
  ) AS attendance_rate_pct
FROM events e
LEFT JOIN attendees a ON a.event_id = e.id
GROUP BY e.id, e.title, e.status, e.capacity;

-- ============================================================
-- STORAGE BUCKETS (create in Supabase dashboard, service key used for uploads)
-- event-posters, certificates, avatars (all public)
-- ============================================================
