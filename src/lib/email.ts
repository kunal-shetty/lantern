import { Resend } from "resend";
import type { Event, Attendee } from "@/types";
import { formatEventDateTime, formatCurrency, absoluteUrl } from "./utils";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = "Lantern <noreply@uselantern.in>";

// ── Ticket confirmation email ─────────────────────────────────
export async function sendTicketEmail(attendee: Attendee, event: Event) {
  const ticketUrl = absoluteUrl(`/ticket/${attendee.ticket_code}`);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><style>
  body { font-family: 'Inter', sans-serif; background: #08080F; color: #f8f9fa; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; padding: 32px 24px; }
  .logo { color: #FF6B2B; font-size: 24px; font-weight: 800; margin-bottom: 32px; }
  .card { background: #141420; border-radius: 16px; padding: 32px; margin-bottom: 24px; border: 1px solid rgba(255,107,43,0.15); }
  .event-title { font-size: 22px; font-weight: 700; color: #f8f9fa; margin-bottom: 8px; }
  .meta { color: #9ca3af; font-size: 14px; margin-bottom: 4px; }
  .ticket-code { background: #08080F; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0; font-family: monospace; font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #FF6B2B; border: 1px dashed rgba(255,107,43,0.4); }
  .btn { display: inline-block; background: linear-gradient(135deg, #FF6B2B, #FFD166); color: #08080F; font-weight: 700; padding: 14px 28px; border-radius: 10px; text-decoration: none; font-size: 16px; margin-top: 16px; }
  .footer { color: #4b5563; font-size: 12px; text-align: center; margin-top: 32px; }
</style></head>
<body>
  <div class="container">
    <div class="logo">🪔 Lantern</div>
    <div class="card">
      <div class="event-title">You're registered for ${event.title}!</div>
      <p class="meta">📅 ${formatEventDateTime(event.start_time)}</p>
      ${event.venue_name ? `<p class="meta">📍 ${event.venue_name}${event.venue_address ? `, ${event.venue_address}` : ""}</p>` : ""}
      ${event.meeting_url ? `<p class="meta">🔗 Online event — join link in your ticket</p>` : ""}
      ${event.ticket_price > 0 ? `<p class="meta">💳 Paid: ${formatCurrency(event.ticket_price)}</p>` : ""}
      
      <div class="ticket-code">${attendee.ticket_code}</div>
      <p style="color:#9ca3af; font-size:13px; text-align:center">Show this code or QR at the venue</p>
      
      <div style="text-align:center">
        <a href="${ticketUrl}" class="btn">View Ticket →</a>
      </div>
    </div>
    <div class="footer">
      <p>You registered with ${attendee.email}. If this wasn't you, please ignore this email.</p>
      <p>Powered by Lantern • uselantern.in</p>
    </div>
  </div>
</body>
</html>`;

  await resend.emails.send({
    from: FROM,
    to: attendee.email,
    subject: `🎟 Your ticket for ${event.title}`,
    html,
  });
}

// ── Approval notification ─────────────────────────────────────
export async function sendApprovalEmail(
  attendee: Attendee,
  event: Event,
  paymentLinkUrl?: string
) {
  const html = `
<!DOCTYPE html><html><head><style>
  body { font-family: sans-serif; background:#08080F; color:#f8f9fa; margin:0; padding:0; }
  .container { max-width:600px; margin:0 auto; padding:32px 24px; }
  .card { background:#141420; border-radius:16px; padding:32px; border:1px solid rgba(255,107,43,0.15); }
  .btn { display:inline-block; background:linear-gradient(135deg,#FF6B2B,#FFD166); color:#08080F; font-weight:700; padding:14px 28px; border-radius:10px; text-decoration:none; }
</style></head><body>
  <div class="container">
    <div style="color:#FF6B2B;font-size:24px;font-weight:800;margin-bottom:32px">🪔 Lantern</div>
    <div class="card">
      <h2>Great news, ${attendee.name}! 🎉</h2>
      <p>Your application for <strong>${event.title}</strong> has been approved.</p>
      ${paymentLinkUrl
        ? `<p>Complete your registration by paying ${formatCurrency(event.ticket_price)}:</p>
           <a href="${paymentLinkUrl}" class="btn">Pay Now & Get Ticket →</a>`
        : `<p>You're all set! Check your ticket below.</p>`}
    </div>
  </div>
</body></html>`;

  await resend.emails.send({
    from: FROM,
    to: attendee.email,
    subject: `✅ You're approved for ${event.title}!`,
    html,
  });
}

// ── Rejection notification ────────────────────────────────────
export async function sendRejectionEmail(attendee: Attendee, event: Event) {
  await resend.emails.send({
    from: FROM,
    to: attendee.email,
    subject: `Update on your application for ${event.title}`,
    html: `<div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:32px">
      <p>Hi ${attendee.name},</p>
      <p>Thank you for applying to <strong>${event.title}</strong>. Unfortunately, we weren't able to offer you a spot this time.</p>
      <p>We hope to see you at a future event!</p>
      <p style="color:#6b7280;font-size:13px">— The Lantern team</p>
    </div>`,
  });
}

// ── Event reminder email ──────────────────────────────────────
export async function sendReminderEmail(
  attendee: Attendee,
  event: Event,
  subject: string,
  body: string
) {
  const ticketUrl = absoluteUrl(`/ticket/${attendee.ticket_code}`);

  await resend.emails.send({
    from: FROM,
    to: attendee.email,
    subject,
    html: `<div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:32px">
      <p>${body}</p>
      <a href="${ticketUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);color:#08080F;font-weight:700;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">View Ticket →</a>
    </div>`,
  });
}
