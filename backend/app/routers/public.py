"""Public registration + waitlist apply — port of public/events/[slug]/{register,apply}."""
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.models.models import AnalyticsEvent, Attendee, Event, EventInvite
from app.models.user import User
from app.schemas import ApplyBody, RegisterBody
from app.services.email_service import send_ticket_email
from app.services.razorpay_service import create_payment_link
from app.utils import assign_ticket_code

router = APIRouter(prefix="/api/public/events", tags=["public"])


@router.get("/{slug}")
async def get_public_event(slug: str, db: AsyncSession = Depends(get_db)):
    """Public event detail for the attendee-facing landing page."""
    event = await _get_published_event(db, slug)
    if not event:
        raise HTTPException(404, "Event not found.")
    return {
        "id": str(event.id), "title": event.title, "slug": event.slug,
        "description": event.description, "event_type": event.event_type,
        "venue_name": event.venue_name, "venue_address": event.venue_address,
        "meeting_url": event.meeting_url, "meeting_platform": event.meeting_platform,
        "start_time": event.start_time.isoformat(), "end_time": event.end_time.isoformat(),
        "timezone": event.timezone, "ticket_price": float(event.ticket_price),
        "capacity": event.capacity, "approval_required": event.approval_required,
        "invite_only": event.invite_only, "poster_url": event.poster_url,
        "tags": event.tags, "organizer_name": event.organizer_name,
        "organizer_contact": event.organizer_contact,
        "status": event.status,
        "registered_count": await _count_attending(db, str(event.id)),
    }


async def _get_published_event(db: AsyncSession, slug: str) -> Event | None:
    result = await db.execute(select(Event).where(Event.slug == slug, Event.status == "published"))
    return result.scalar_one_or_none()


async def _count_attending(db: AsyncSession, event_id: str) -> int:
    return (
        await db.scalar(
            select(func.count()).select_from(Attendee).where(
                Attendee.event_id == event_id, Attendee.status.in_(["registered", "checked_in"])
            )
        )
    ) or 0


@router.post("/{slug}/register")
async def register(slug: str, body: RegisterBody, db: AsyncSession = Depends(get_db)):
    event = await _get_published_event(db, slug)
    if not event:
        raise HTTPException(404, "Event not found or not published.")
    if event.approval_required:
        raise HTTPException(400, "This event requires approval. Use the apply endpoint.")

    attending = await _count_attending(db, str(event.id))
    if attending >= event.capacity:
        raise HTTPException(409, "This event is full.")

    # Organizer plan attendee limits
    user = await db.get(User, event.user_id)
    plan_limits = {"lite": 25, "pro": 100}
    limit = plan_limits.get(user.plan if user else "lite")
    if limit is not None and attending >= limit:
        raise HTTPException(403, "Organizer's plan attendee limit reached.")

    email = body.email.lower().strip()
    existing = await db.execute(
        select(Attendee).where(Attendee.event_id == event.id, Attendee.email == email)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(409, "You're already registered for this event.")

    if event.invite_only:
        invite = await db.execute(
            select(EventInvite).where(EventInvite.event_id == event.id, EventInvite.email == email)
        )
        if not invite.scalar_one_or_none():
            raise HTTPException(403, "This event is invite-only. Your email is not on the guest list.")

    # Free event → immediate registration
    if not event.ticket_price:
        attendee = Attendee(
            id=uuid.uuid4(),
            event_id=event.id,
            name=body.name,
            email=email,
            phone=body.phone,
            status="registered",
            payment_status="paid",
            payment_amount=0,
        )
        db.add(attendee)
        await db.flush()
        await assign_ticket_code(db, attendee)
        await db.flush()
        db.add(AnalyticsEvent(event_id=event.id, event_type="payment_success"))
        try:
            await send_ticket_email(attendee, event)
        except Exception:
            pass
        return {"message": "You're registered! Check your email for your ticket.", "ticket_code": attendee.ticket_code}

    # Paid event → Razorpay payment link
    attendee = Attendee(
        id=uuid.uuid4(),
        event_id=event.id,
        name=body.name,
        email=email,
        phone=body.phone,
        status="approved",
        payment_status="pending",
        payment_amount=float(event.ticket_price),
    )
    db.add(attendee)
    await db.flush()
    db.add(AnalyticsEvent(event_id=event.id, event_type="payment_start"))

    try:
        link = await create_payment_link(
            amount=float(event.ticket_price),
            description=f"Ticket for {event.title}",
            customer_name=body.name,
            customer_email=email,
            customer_phone=body.phone,
            attendee_id=str(attendee.id),
            event_slug=slug,
        )
    except Exception as e:
        raise HTTPException(500, str(e) or "Failed to create payment link.")

    attendee.payment_link_id = link.get("id")
    attendee.payment_link_url = link.get("short_url")
    await db.flush()
    return {"message": "Redirecting to payment...", "payment_url": link.get("short_url")}


@router.post("/{slug}/apply")
async def apply(slug: str, body: ApplyBody, db: AsyncSession = Depends(get_db)):
    event = await _get_published_event(db, slug)
    if not event:
        raise HTTPException(404, "Event not found.")
    if not event.approval_required:
        raise HTTPException(400, "This event does not require an application.")

    email = body.email.lower().strip()
    existing = await db.execute(
        select(Attendee).where(Attendee.event_id == event.id, Attendee.email == email)
    )
    found = existing.scalar_one_or_none()
    if found:
        msgs = {
            "waitlisted": "You've already applied. The organizer will review your application soon.",
            "rejected": "Your previous application was not approved for this event.",
        }
        raise HTTPException(409, msgs.get(found.status, "You're already registered for this event."))

    attendee = Attendee(
        id=uuid.uuid4(),
        event_id=event.id,
        name=body.name,
        email=email,
        phone=body.phone,
        application_text=body.application_text,
        status="waitlisted",
        payment_status="pending",
    )
    db.add(attendee)
    await db.flush()
    db.add(AnalyticsEvent(event_id=event.id, event_type="apply_click"))

    # AI scoring happens on-demand via /api/ai when the organizer opens the applicant list.
    return {
        "message": "Your application has been submitted! The organizer will review it and notify you by email.",
        "attendee_id": str(attendee.id),
    }
