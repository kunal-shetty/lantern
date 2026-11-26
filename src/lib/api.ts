// ============================================================
// Lantern API client — talks to the FastAPI backend.
// Replaces src/lib/supabase.ts + supabase-server.ts + all /api routes.
// ============================================================

import type { Attendee, CreateEventBody, Event, EventStats, RegisterBody, ApplyBody, CheckinBody, Profile } from "@/types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const TOKEN_KEY = "lantern_token";
export const SESSION_COOKIE = "lantern_session";

// ── Token storage (localStorage — works in browser & Capacitor WebView) ──
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  // Cookie mirrors the session so server middleware can gate routes.
  document.cookie = `${SESSION_COOKIE}=1; path=/; max-age=${7 * 24 * 3600}; samesite=lax`;
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${SESSION_COOKIE}=; path=/; max-age=0`;
}

// ── Fetch wrapper ────────────────────────────────────────────
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const { method = "GET", body, auth = true } = options;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      message = typeof data.detail === "string" ? data.detail : data.detail?.[0]?.msg ?? data.error ?? message;
    } catch { /* non-JSON error body */ }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Auth ─────────────────────────────────────────────────────
export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: Profile;
}

export const auth = {
  async signUp(email: string, password: string, name?: string) {
    const res = await request<AuthResponse>("/api/auth/signup", {
      method: "POST",
      auth: false,
      body: { email, password, name },
    });
    setToken(res.access_token);
    return res;
  },

  async signIn(email: string, password: string) {
    const res = await request<AuthResponse>("/api/auth/signin", {
      method: "POST",
      auth: false,
      body: { email, password },
    });
    setToken(res.access_token);
    return res;
  },

  async me() {
    return request<Profile>("/api/auth/me");
  },

  async updateMe(patch: { name?: string; phone?: string; bio?: string; onboarding_completed?: boolean }) {
    return request<Profile>("/api/auth/me", { method: "PATCH", body: patch });
  },

  signOut() {
    clearToken();
  },
};

// ── Events ───────────────────────────────────────────────────
export const eventsApi = {
  list: () => request<Event[]>("/api/events"),
  get: (id: string) => request<Event>(`/api/events/${id}`),
  create: (body: CreateEventBody) =>
    request<{ id: string; slug: string; status: string }>("/api/events", { method: "POST", body }),
  update: (id: string, patch: Partial<CreateEventBody> & { status?: string }) =>
    request<{ id: string; status: string }>(`/api/events/${id}`, { method: "PATCH", body: patch }),
  delete: (id: string) => request<{ deleted: boolean }>(`/api/events/${id}`, { method: "DELETE" }),
  stats: (ids: string[]) =>
    request<EventStats[]>(`/api/events/stats?ids=${ids.join(",")}`),
  attendees: (eventId: string) => request<Attendee[]>(`/api/attendees/event/${eventId}`),
};

// ── Public (attendee-facing) ─────────────────────────────────
export const publicApi = {
  getEvent: (slug: string) =>
    request<Event>(`/api/public/events/${slug}`, { auth: false }),
  register: (slug: string, body: RegisterBody) =>
    request<{ message: string; ticket_code?: string; payment_url?: string }>(
      `/api/public/events/${slug}/register`, { method: "POST", body, auth: false }
    ),
  apply: (slug: string, body: ApplyBody) =>
    request<{ message: string; attendee_id: string }>(
      `/api/public/events/${slug}/apply`, { method: "POST", body, auth: false }
    ),
};

// ── Tickets / checkin ────────────────────────────────────────
export const ticketsApi = {
  get: (code: string) =>
    request<{ attendee: Attendee; event: Event }>(`/api/tickets/${code}`, { auth: false }),
  checkin: (body: CheckinBody) =>
    request<{ success: boolean; message: string; attendee?: { name: string; event_title: string; ticket_code: string } }>(
      "/api/checkin", { method: "POST", body }
    ),
};

// ── Approvals ────────────────────────────────────────────────
export const attendeesApi = {
  approve: (id: string) =>
    request<{ success: boolean; payment_link_url: string | null }>(`/api/attendees/${id}/approve`, { method: "POST" }),
  reject: (id: string) => request<{ success: boolean }>(`/api/attendees/${id}/reject`, { method: "POST" }),
  score: (id: string) =>
    request<{ score: number; summary: string; tags: string[] }>(`/api/attendees/${id}/score`, { method: "POST" }),
};

// ── AI ───────────────────────────────────────────────────────
export const aiApi = {
  generate: (action: string, payload: { prompt?: string; context?: Record<string, unknown> }) =>
    request<Record<string, unknown>>("/api/ai", { method: "POST", body: { action, ...payload } }),
};

// ── Analytics ────────────────────────────────────────────────
export const analyticsApi = {
  track: (event_id: string, event_type: string, session_id?: string) =>
    request<{ ok: boolean }>("/api/analytics", {
      method: "POST",
      body: { event_id, event_type, session_id },
      auth: false,
    }),
};

// ── Certificates ─────────────────────────────────────────────
export const certificatesApi = {
  send: (event_id: string) =>
    request<{ sent: number; failed: number; total: number }>("/api/certificates/send", {
      method: "POST",
      body: { event_id },
    }),
};
