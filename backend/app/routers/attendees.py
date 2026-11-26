"""Attendee approve/reject + organizer attendee listing — port of attendees/[id] routes."""
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Attendee, Event
from app.models.user import User
from app.services.email_service import send_approval_email, send_rejection_email, send_ticket_email
from app.services.razorpay_service import create_payment_link

router = APIRouter(prefix="/api/attendees", tags=["attendees"])


async def _get_attendee_with_event(db: AsyncSession, attendee_id: str) -> tuple[Attendee, Event]:
    result = await db.execute(
        select(Attendee, Event).join(Event, Attendee.event_id == Event.id).where(Attendee.id == attendee_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(404, "Attendee not found.")
    return row[0], row[1]


def _own_or_403(event: Event, user: User):
    if event.user_id != user.id:
        raise HTTPException(403, "Forbidden.")


def _serialize(a: Attendee) -> dict:
    return {
        "id": str(a.id), "event_id": str(a.event_id), "name": a.name, "email": a.email,
        "phone": a.phone, "application_text": a.application_text, "status": a.status,
        "ticket_code": a.ticket_code, "payment_id": a.payment_id,
        "payment_link_id": a.payment_link_id, "payment_link_url": a.payment_link_url,
        "payment_status": a.payment_status,
        "payment_amount": float(a.payment_amount) if a.payment_amount else None,
        "payment_paid_at": a.payment_paid_at.isoformat() if a.payment_paid_at else None,
        "organizer_note": a.organizer_note,
        "ai_fit_score": float(a.ai_fit_score) if a.ai_fit_score is not None else None,
        "ai_fit_summary": a.ai_fit_summary,
        "created_at": a.created_at.isoformat(),
        "updated_at": a.updated_at.isoformat(),
    }


@router.get("/event/{event_id}")
async def list_attendees(event_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Event).where(Event.id == event_id, Event.user_id == user.id)
    )
    if not result.scalar_one_or_none():
        raise HTTPException(404, "Event not found.")
    result = await db.execute(
        select(Attendee).where(Attendee.event_id == event_id).order_by(Attendee.created_at.desc())
    )
    return [_serialize(a) for a in result.scalars()]


@router.post("/{attendee_id}/approve")
async def approve(attendee_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attendee, event = await _get_attendee_with_event(db, attendee_id)
    _own_or_403(event, user)

    if attendee.status != "waitlisted":
        raise HTTPException(400, f"Attendee is already {attendee.status}.")

    attendee.status = "approved"
    attendee.approved_at = datetime.utcnow()
    await db.flush()

    payment_link_url = None

    if not event.ticket_price:
        attendee.status = "registered"
        attendee.payment_status = "paid"
        attendee.payment_amount = 0
        from app.utils import assign_ticket_code

        await assign_ticket_code(db, attendee)
        await db.flush()
        try:
            await send_ticket_email(attendee, event)
        except Exception:
            pass
    else:
        try:
            link = await create_payment_link(
                amount=float(event.ticket_price),
                description=f"Ticket for {event.title}",
                customer_name=attendee.name,
                customer_email=attendee.email,
                customer_phone=attendee.phone,
                attendee_id=attendee_id,
                event_slug=event.slug,
            )
            payment_link_url = link.get("short_url")
            attendee.payment_link_id = link.get("id")
            attendee.payment_link_url = payment_link_url
            await db.flush()
        except Exception:
            pass  # organizer can resend; don't block approval

    try:
        await send_approval_email(attendee, event, payment_link_url)
    except Exception:
        pass

    return {"success": True, "payment_link_url": payment_link_url}


@router.post("/{attendee_id}/reject")
async def reject(attendee_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attendee, event = await _get_attendee_with_event(db, attendee_id)
    _own_or_403(event, user)

    attendee.status = "rejected"
    attendee.rejected_at = datetime.utcnow()
    await db.flush()

    try:
        await send_rejection_email(attendee, event)
    except Exception:
        pass

    return {"success": True}


@router.post("/{attendee_id}/score")
async def score(attendee_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """AI-score an applicant (on-demand, replaces the old fire-and-forget fetch)."""
    from app.services.ai_service import score_application

    attendee, event = await _get_attendee_with_event(db, attendee_id)
    _own_or_403(event, user)
    if not attendee.application_text:
        raise HTTPException(400, "No application text to score.")

    result = await score_application(
        event.title, event.description or "", attendee.application_text, attendee.name
    )
    attendee.ai_fit_score = result.get("score")
    attendee.ai_fit_summary = result.get("summary")
    await db.flush()
    return result


@router.get("/{attendee_id}")
async def get_attendee(attendee_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    attendee, event = await _get_attendee_with_event(db, attendee_id)
    _own_or_403(event, user)
    return _serialize(attendee)
