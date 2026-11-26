"""Transactional email via Resend — port of src/lib/email.ts."""
from datetime import datetime

import httpx

from app.core.config import settings


async def _send(to: str, subject: str, html: str) -> None:
    async with httpx.AsyncClient(timeout=30) as client:
        await client.post(
            "https://api.resend.com/emails",
            json={"from": settings.EMAIL_FROM, "to": [to], "subject": subject, "html": html},
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
        )


def _fmt_dt(iso: str | datetime) -> str:
    if isinstance(iso, str):
        try:
            iso = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        except ValueError:
            return str(iso)
    return iso.strftime("%a, %d %b %Y · %I:%M %p")


def _fmt_money(amount: float) -> str:
    return f"₹{int(amount):,}"


def _ticket_url(ticket_code: str | None) -> str:
    return f"{settings.APP_URL}/ticket/{ticket_code}"


def _wrap(inner: str) -> str:
    return f"""<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
<body style="font-family:'Inter',sans-serif;background:#08080F;color:#f8f9fa;margin:0;padding:0">
<div style="max-width:600px;margin:0 auto;padding:32px 24px">
<div style="color:#FF6B2B;font-size:24px;font-weight:800;margin-bottom:32px">🪔 Lantern</div>
{inner}
<div style="color:#4b5563;font-size:12px;text-align:center;margin-top:32px">Powered by Lantern · uselantern.in</div>
</div></body></html>"""


async def send_ticket_email(attendee, event) -> None:
    venue = f'📍 {event.venue_name}{", " + event.venue_address if event.venue_address else ""}' if event.venue_name else ""
    online = "🔗 Online event — join link in your ticket" if event.meeting_url else ""
    price = f"💳 Paid: {_fmt_money(event.ticket_price)}" if event.ticket_price else ""
    html = _wrap(f"""
<div style="background:#141420;border-radius:16px;padding:32px;border:1px solid rgba(255,107,43,.15)">
<h2 style="color:#f8f9fa;margin:0 0 8px">You're registered for {event.title}!</h2>
<p style="color:#9ca3af">📅 {_fmt_dt(event.start_time)}</p>
<p style="color:#9ca3af">{venue}</p>
<p style="color:#9ca3af">{online}</p>
<p style="color:#9ca3af">{price}</p>
<div style="background:#08080F;border-radius:8px;padding:16px;text-align:center;margin:24px 0;
     font-family:monospace;font-size:28px;font-weight:800;letter-spacing:6px;color:#FF6B2B;
     border:1px dashed rgba(255,107,43,.4)">{attendee.ticket_code}</div>
<p style="color:#9ca3af;text-align:center">Show this code or QR at the venue</p>
<div style="text-align:center"><a href="{_ticket_url(attendee.ticket_code)}"
  style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);color:#08080F;
  font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none;margin-top:16px">View Ticket →</a></div>
</div>""")
    await _send(attendee.email, f"🎟 Your ticket for {event.title}", html)


async def send_approval_email(attendee, event, payment_link_url: str | None = None) -> None:
    if payment_link_url:
        cta = f'<p>Complete your registration by paying {_fmt_money(event.ticket_price)}:</p>\
<a href="{payment_link_url}" style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);color:#08080F;font-weight:700;padding:14px 28px;border-radius:10px;text-decoration:none">Pay Now & Get Ticket →</a>'
    else:
        cta = "<p>You're all set! Check your ticket below.</p>"
    html = _wrap(f"""
<div style="background:#141420;border-radius:16px;padding:32px;border:1px solid rgba(255,107,43,.15)">
<h2>Great news, {attendee.name}! 🎉</h2>
<p>Your application for <strong>{event.title}</strong> has been approved.</p>
{cta}
</div>""")
    await _send(attendee.email, f"✅ You're approved for {event.title}!", html)


async def send_rejection_email(attendee, event) -> None:
    html = _wrap(f"""
<p>Hi {attendee.name},</p>
<p>Thank you for applying to <strong>{event.title}</strong>. Unfortunately, we weren't able to
offer you a spot this time.</p>
<p>We hope to see you at a future event!</p>""")
    await _send(attendee.email, f"Update on your application for {event.title}", html)


async def send_reminder_email(attendee, event, subject: str, body: str) -> None:
    html = _wrap(f"""
<p>{body}</p>
<a href="{_ticket_url(attendee.ticket_code)}"
  style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);color:#08080F;
  font-weight:700;padding:12px 24px;border-radius:8px;text-decoration:none;margin-top:16px">View Ticket →</a>""")
    await _send(attendee.email, subject, html)


async def send_certificate_email(attendee, event, certificate_url: str | None, pdf_b64: str | None = None) -> None:
    """Send certificate email. When Resend supports attachments pass pdf_b64."""
    cta = (
        f'<a href="{certificate_url}" style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);'
        'color:#08080F;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;margin-top:16px">'
        "Download Certificate →</a>"
        if certificate_url
        else ""
    )
    html = _wrap(f"""
<h2>Congratulations, {attendee.name}! 🏆</h2>
<p style="color:#9ca3af">Thank you for attending <strong style="color:#f8f9fa">{event.title}</strong>.</p>
<p style="color:#9ca3af">Your certificate of participation is attached to this email.</p>
{cta}""")
    # Resend supports attachments via base64 content
    payload = {
        "from": settings.EMAIL_FROM,
        "to": [attendee.email],
        "subject": f"Your certificate for {event.title} 🏆",
        "html": html,
    }
    if pdf_b64:
        payload["attachments"] = [
            {
                "filename": f"certificate-{attendee.name.replace(' ', '-').lower()}.pdf",
                "content": pdf_b64,
            }
        ]
    async with httpx.AsyncClient(timeout=60) as client:
        await client.post(
            "https://api.resend.com/emails",
            json=payload,
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
        )
