"""Certificate PDF generation/sending + analytics ingestion — port of api/certificates/send."""
import hashlib
import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfgen import canvas
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import AnalyticsEvent, Attendee, Certificate, Event
from app.models.user import User
from app.schemas import AnalyticsBody
from app.services.email_service import send_certificate_email
from app.services.storage_service import upload_certificate

router = APIRouter(tags=["certificates"])


def _generate_certificate_pdf(attendee_name: str, event_title: str, event_date: str, organizer_name: str) -> bytes:
    buf = io.BytesIO()
    width, height = landscape(A4)  # 842 x 595
    c = canvas.Canvas(buf, pagesize=(width, height))

    flame = HexColor("#FF6B2B")
    gold = HexColor("#FFD166")
    dark = HexColor("#08080F")
    muted = HexColor("#6b7280")
    white = HexColor("#F8F9FA")

    c.setFillColor(dark)
    c.rect(0, 0, width, height, fill=1, stroke=0)
    c.setFillColor(flame)
    c.rect(0, height - 8, width, 8, fill=1, stroke=0)
    c.rect(0, 0, width, 8, fill=1, stroke=0)

    c.setFillColor(flame)
    c.setFont("Helvetica-Bold", 14)
    c.drawString(60, height - 60, "LANTERN")

    c.setFillColor(muted)
    c.setFont("Helvetica", 13)
    c.drawCentredString(width / 2, height - 100, "C E R T I F I C A T E   O F   P A R T I C I P A T I O N")

    c.setStrokeColor(flame)
    c.setLineWidth(0.5)
    c.line(60, height - 120, width - 60, height - 120)

    c.setFont("Helvetica", 14)
    c.drawCentredString(width / 2, height - 165, "This certifies that")

    name_size = 36 if len(attendee_name) > 20 else 44
    c.setFillColor(white)
    c.setFont("Helvetica-Bold", name_size)
    c.drawCentredString(width / 2, height - 225, attendee_name)

    c.setStrokeColor(gold)
    c.setLineWidth(1.5)
    name_w = c.stringWidth(attendee_name, "Helvetica-Bold", name_size)
    c.line(width / 2 - name_w / 2 - 10, height - 240, width / 2 + name_w / 2 + 10, height - 240)

    c.setFillColor(muted)
    c.setFont("Helvetica", 14)
    c.drawCentredString(width / 2, height - 280, "has successfully participated in")

    title_size = 20 if len(event_title) > 40 else 26
    c.setFillColor(flame)
    c.setFont("Helvetica-Bold", title_size)
    c.drawCentredString(width / 2, height - 325, event_title)

    c.setFillColor(muted)
    c.setFont("Helvetica", 13)
    c.drawCentredString(width / 2, height - 370, f"held on {event_date}")

    c.setStrokeColor(muted)
    c.setLineWidth(1)
    c.line(80, 120, 240, 120)

    c.setFillColor(white)
    c.setFont("Helvetica-Bold", 12)
    c.drawString(80, 100, organizer_name)
    c.setFillColor(muted)
    c.setFont("Helvetica", 10)
    c.drawString(80, 84, "Organizer")
    c.drawRightString(width - 60, 95, "Issued via Lantern · uselantern.in")

    c.showPage()
    c.save()
    return buf.getvalue()


@router.post("/api/certificates/send")
async def send_certificates(request: Request, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    body = await request.json()
    event_id = body.get("event_id")
    if not event_id:
        raise HTTPException(400, "event_id required.")

    result = await db.execute(select(Event).where(Event.id == event_id, Event.user_id == user.id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(404, "Event not found.")

    result = await db.execute(
        select(Attendee).where(
            Attendee.event_id == event_id,
            Attendee.status == "checked_in",
            Attendee.certificate_issued_at.is_(None),
        )
    )
    attendees = result.scalars().all()

    if not attendees:
        return {"message": "No eligible attendees (must be checked in)."}

    event_date = event.start_time.strftime("%-d %B %Y") if hasattr(event.start_time, "strftime") else str(event.start_time)
    organizer = event.organizer_name or "The Organizer"

    sent, failed = 0, 0
    for attendee in attendees:
        try:
            pdf = _generate_certificate_pdf(attendee.name, event.title, event_date, organizer)

            certificate_url = await upload_certificate(str(event.id), str(attendee.id), pdf)

            import base64

            cert = Certificate(
                attendee_id=attendee.id,
                event_id=event.id,
                certificate_url=certificate_url,
                certificate_code=hashlib.sha256(f"{event.id}{attendee.id}".encode()).hexdigest()[:16],
            )
            db.add(cert)
            await db.flush()

            await send_certificate_email(
                attendee,
                event,
                certificate_url,
                pdf_b64=base64.b64encode(pdf).decode() if not certificate_url else None,
            )

            attendee.certificate_issued_at = datetime.utcnow()
            await db.flush()
            sent += 1
        except Exception:
            failed += 1

    return {"sent": sent, "failed": failed, "total": len(attendees)}


@router.post("/api/analytics")
async def track(body: AnalyticsBody, request: Request, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else ""
    ip_hash = hashlib.sha256(f"{ip}{settings.IP_HASH_SALT}".encode()).hexdigest()[:16]
    db.add(
        AnalyticsEvent(
            event_id=body.event_id,
            event_type=body.event_type,
            session_id=body.session_id,
            ip_hash=ip_hash,
            referrer=body.referrer,
        )
    )
    await db.flush()
    return {"ok": True}
