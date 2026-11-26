"""Ticket lookup + QR check-in — port of api/tickets/[code] and api/checkin."""
import hashlib
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import AnalyticsEvent, Attendee, Event
from app.models.user import User
from app.schemas import CheckinBody, CheckinResult

router = APIRouter(tags=["tickets"])


@router.get("/api/tickets/{code}")
async def get_ticket(code: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Attendee, Event)
        .join(Event, Attendee.event_id == Event.id)
        .where(Attendee.ticket_code == code.upper())
    )
    row = result.first()
    if not row:
        raise HTTPException(404, "Ticket not found.")
    attendee, event = (row[0], row[1])

    # Don't expose meeting_url unless paid/registered (free events count as paid)
    safe_event = {
        "id": str(event.id), "title": event.title, "slug": event.slug,
        "event_type": event.event_type,
        "venue_name": event.venue_name, "venue_address": event.venue_address,
        "meeting_url": event.meeting_url if (attendee.payment_status == "paid" or not event.ticket_price) else None,
        "meeting_platform": event.meeting_platform,
        "start_time": event.start_time.isoformat(),
        "end_time": event.end_time.isoformat(),
        "timezone": event.timezone,
        "ticket_price": float(event.ticket_price),
        "poster_url": event.poster_url,
        "organizer_name": event.organizer_name,
        "organizer_contact": event.organizer_contact,
        "status": event.status,
    }

    return {
        "attendee": {
            "id": str(attendee.id),
            "name": attendee.name,
            "email": attendee.email,
            "status": attendee.status,
            "ticket_code": attendee.ticket_code,
            "payment_status": attendee.payment_status,
        },
        "event": safe_event,
    }


@router.post("/api/checkin", response_model=CheckinResult)
async def checkin(body: CheckinBody, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    code = body.ticket_code.strip().upper()
    result = await db.execute(
        select(Attendee, Event).join(Event, Attendee.event_id == Event.id).where(Attendee.ticket_code == code)
    )
    row = result.first()
    if not row:
        return CheckinResult(success=False, message="Invalid ticket. This code doesn't match any attendee.")

    attendee, event = (row[0], row[1])

    if event.user_id != user.id:
        return CheckinResult(success=False, message="This ticket is for a different event.")

    if attendee.status == "checked_in":
        return CheckinResult(
            success=False,
            message=f"Already checked in at {attendee.checked_in_at.strftime('%H:%M') if attendee.checked_in_at else ''}.",
            attendee={"name": attendee.name, "event_title": event.title, "ticket_code": attendee.ticket_code},
        )

    if attendee.status != "registered" or attendee.payment_status != "paid":
        is_free = not event.ticket_price or float(event.ticket_price) == 0
        if not is_free:
            return CheckinResult(
                success=False,
                message=f'Attendee status is "{attendee.status}" — payment may be incomplete.',
            )

    attendee.status = "checked_in"
    attendee.checked_in_at = datetime.utcnow()
    await db.flush()

    db.add(AnalyticsEvent(event_id=event.id, event_type="qr_scan"))

    return CheckinResult(
        success=True,
        message="Checked in successfully!",
        attendee={"name": attendee.name, "event_title": event.title, "ticket_code": attendee.ticket_code},
    )
