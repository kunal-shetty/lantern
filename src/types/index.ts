// ============================================================
// LANTERN — TypeScript Types
// Mirrors the Supabase schema exactly.
// ============================================================

export type Plan = "lite" | "pro" | "quantum" | "apex";
export type EventType = "offline" | "online" | "hybrid";
export type EventStatus = "draft" | "published" | "cancelled" | "completed";
export type AttendeeStatus = "waitlisted" | "approved" | "rejected" | "registered" | "checked_in" | "cancelled";
export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type ReminderType = "24h" | "2h" | "15min" | "custom" | "followup";
export type ReminderChannel = "email" | "whatsapp";
export type AnalyticsEventType =
  | "page_view"
  | "register_click"
  | "apply_click"
  | "payment_start"
  | "payment_success"
  | "ticket_download"
  | "join_click"
  | "qr_scan";

// ------------------------------------------------------------------

export interface Profile {
  id: string;
  name: string | null;
  email: string;
  avatar_url: string | null;
  phone: string | null;
  bio: string | null;
  plan: Plan;
  plan_expires_at: string | null;
  razorpay_contact_id: string | null;
  razorpay_account_id: string | null;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface Event {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  description: string | null;
  event_type: EventType;
  venue_name: string | null;
  venue_address: string | null;
  venue_lat: number | null;
  venue_lng: number | null;
  meeting_url: string | null;
  meeting_platform: "zoom" | "meet" | "teams" | "other" | null;
  start_time: string;
  end_time: string;
  timezone: string;
  ticket_price: number;
  capacity: number;
  approval_required: boolean;
  invite_only: boolean;
  poster_url: string | null;
  tags: string[] | null;
  organizer_name: string | null;
  organizer_contact: string | null;
  ai_description: string | null;
  ai_agenda: string | null;
  ai_outcomes: string[] | null;
  status: EventStatus;
  published_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Attendee {
  id: string;
  event_id: string;
  name: string;
  email: string;
  phone: string | null;
  application_text: string | null;
  status: AttendeeStatus;
  ticket_code: string | null;
  payment_id: string | null;
  payment_link_id: string | null;
  payment_link_url: string | null;
  payment_status: PaymentStatus;
  payment_amount: number | null;
  payment_paid_at: string | null;
  organizer_note: string | null;
  ai_fit_score: number | null;
  ai_fit_summary: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  checked_in_at: string | null;
  certificate_issued_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Ticket {
  id: string;
  attendee_id: string;
  event_id: string;
  ticket_code: string;
  qr_token: string;
  issued_at: string;
  emailed_at: string | null;
  downloaded_at: string | null;
}

export interface Certificate {
  id: string;
  attendee_id: string;
  event_id: string;
  certificate_url: string | null;
  certificate_code: string;
  issued_at: string;
  emailed_at: string | null;
  downloaded_at: string | null;
}

export interface Reminder {
  id: string;
  event_id: string;
  reminder_type: ReminderType;
  channel: ReminderChannel;
  subject: string | null;
  body: string | null;
  scheduled_at: string;
  sent_at: string | null;
  status: "pending" | "sent" | "failed" | "skipped";
  created_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan: Plan;
  razorpay_subscription_id: string | null;
  razorpay_payment_id: string | null;
  amount: number | null;
  currency: string;
  status: "active" | "cancelled" | "expired" | "paused";
  started_at: string;
  expires_at: string | null;
  cancelled_at: string | null;
  created_at: string;
}

export interface EventStats {
  event_id: string;
  title: string;
  status: EventStatus;
  capacity: number;
  total_applications: number;
  waitlisted_count: number;
  approved_count: number;
  rejected_count: number;
  registered_count: number;
  checked_in_count: number;
  paid_count: number;
  total_revenue: number;
  attendance_rate_pct: number | null;
}

// ------------------------------------------------------------------
// API Request / Response types

export interface CreateEventBody {
  title: string;
  description?: string;
  event_type: EventType;
  venue_name?: string;
  venue_address?: string;
  meeting_url?: string;
  meeting_platform?: "zoom" | "meet" | "teams" | "other";
  start_time: string;
  end_time: string;
  ticket_price: number;
  capacity: number;
  approval_required: boolean;
  invite_only: boolean;
  organizer_name?: string;
  organizer_contact?: string;
  tags?: string[];
  poster_url?: string;
}

export interface RegisterBody {
  name: string;
  email: string;
  phone?: string;
}

export interface ApplyBody {
  name: string;
  email: string;
  phone?: string;
  application_text: string;
}

export interface CheckinBody {
  ticket_code: string;
}

export type AIAction =
  | "generate_event"
  | "generate_reminder"
  | "generate_followup"
  | "score_application"
  | "generate_description";

export interface AIRequestBody {
  action: AIAction;
  prompt?: string;
  context?: Record<string, unknown>;
}

export interface PlanLimit {
  plan: Plan;
  max_events: number | null;
  max_attendees_per_event: number | null;
  unlimited_events: boolean;
  unlimited_attendees: boolean;
  ai_features: boolean;
  priority_support: boolean;
  custom_branding: boolean;
  advanced_analytics: boolean;
  price_monthly_inr: number;
}

// ------------------------------------------------------------------
// UI helpers

export interface ToastMessage {
  title: string;
  description?: string;
  variant?: "default" | "destructive";
}

export interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}
