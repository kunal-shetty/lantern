"""Events CRUD — port of src/app/api/events/* routes."""
import re
import time
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Event
from app.models.user import User
from app.schemas import EventCreate, EventUpdate

router = APIRouter(prefix="/api/events", tags=["events"])

PLAN_EVENT_LIMITS = {"lite": 1, "pro": None, "quantum": None, "apex": None}


def slugify(title: str) -> str:
    slug = re.sub(r"[^a-z0-9\s]", "", title.lower())
    slug = re.sub(r"\s+", "-", slug.strip())
    return slug[:60] or "event"


@router.get("")
async def list_events(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Event).where(Event.user_id == user.id).order_by(Event.created_at.desc())
    )
    return [
        {
            "id": str(e.id), "user_id": str(e.user_id), "title": e.title, "slug": e.slug,
            "description": e.description, "event_type": e.event_type,
            "venue_name": e.venue_name, "venue_address": e.venue_address,
            "meeting_url": e.meeting_url, "meeting_platform": e.meeting_platform,
            "start_time": e.start_time.isoformat(), "end_time": e.end_time.isoformat(),
            "ticket_price": float(e.ticket_price), "capacity": e.capacity,
            "approval_required": e.approval_required, "invite_only": e.invite_only,
            "poster_url": e.poster_url, "tags": e.tags,
            "organizer_name": e.organizer_name, "organizer_contact": e.organizer_contact,
            "status": e.status, "created_at": e.created_at.isoformat(),
            "updated_at": e.updated_at.isoformat(),
        }
        for e in result.scalars()
    ]


@router.post("", status_code=201)
async def create_event(body: EventCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Plan limits (lite: max 1 event ever)
    limit = PLAN_EVENT_LIMITS.get(user.plan)
    if limit is not None:
        count = await db.scalar(select(func.count()).select_from(Event).where(Event.user_id == user.id))
        if count >= limit:
            raise HTTPException(403, "Lite plan is limited to 1 event. Upgrade to Pro.")

    if body.end_time <= body.start_time:
        raise HTTPException(422, "end_time must be after start_time.")

    slug = f"{slugify(body.title)}-{format(int(time.time() * 1000), 'x')}"
    event = Event(
        id=uuid.uuid4(),
        user_id=user.id,
        slug=slug,
        status="draft",
        **body.model_dump(),
    )
    db.add(event)
    await db.flush()
    return {"id": str(event.id), "slug": event.slug, "status": event.status, "message": "Event created."}


@router.get("/stats")
async def get_stats(ids: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Aggregate stats for a comma-separated list of event ids (event_stats view)."""
    from sqlalchemy import text

    id_list = [i.strip() for i in ids.split(",") if i.strip()]
    if not id_list:
        return []
    # event_stats is a view — verify ownership first
    result = await db.execute(
        select(Event.id).where(Event.id.in_(id_list), Event.user_id == user.id)
    )
    allowed = [str(r[0]) for r in result]
    if not allowed:
        return []
    rows = await db.execute(
        text("SELECT * FROM event_stats WHERE event_id = ANY(:ids)"),
        {"ids": allowed},
    )
    return [
        {
            "event_id": str(r.event_id), "title": r.title, "status": r.status,
            "capacity": r.capacity, "total_applications": r.total_applications,
            "waitlisted_count": r.waitlisted_count, "approved_count": r.approved_count,
            "rejected_count": r.rejected_count, "registered_count": r.registered_count,
            "checked_in_count": r.checked_in_count, "paid_count": r.paid_count,
            "total_revenue": float(r.total_revenue),
            "attendance_rate_pct": float(r.attendance_rate_pct) if r.attendance_rate_pct is not None else None,
        }
        for r in rows
    ]


@router.get("/{event_id}")
async def get_event(event_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Event).where(Event.id == event_id, Event.user_id == user.id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(404, "Not found")
    return _serialize_event(event)


@router.patch("/{event_id}")
async def patch_event(event_id: str, body: EventUpdate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Event).where(Event.id == event_id, Event.user_id == user.id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(404, "Not found")

    updates = body.model_dump(exclude_unset=True)
    if updates.get("status") == "published" and not updates.get("published_at"):
        event.published_at = datetime.utcnow()
    if "status" in updates:
        event.status = updates.pop("status")
    for k, v in updates.items():
        setattr(event, k, v)
    db.add(event)
    await db.flush()
    return {"id": str(event.id), "slug": event.slug, "status": event.status}


@router.delete("/{event_id}")
async def delete_event(event_id: str, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Event).where(Event.id == event_id, Event.user_id == user.id))
    event = result.scalar_one_or_none()
    if not event:
        raise HTTPException(404, "Not found")
    await db.delete(event)
    await db.flush()
    return {"deleted": True}


def _serialize_event(e: Event) -> dict:
    return {
        "id": str(e.id), "user_id": str(e.user_id), "title": e.title, "slug": e.slug,
        "description": e.description, "event_type": e.event_type,
        "venue_name": e.venue_name, "venue_address": e.venue_address,
        "meeting_url": e.meeting_url, "meeting_platform": e.meeting_platform,
        "start_time": e.start_time.isoformat(), "end_time": e.end_time.isoformat(),
        "ticket_price": float(e.ticket_price), "capacity": e.capacity,
        "approval_required": e.approval_required, "invite_only": e.invite_only,
        "poster_url": e.poster_url, "tags": e.tags,
        "organizer_name": e.organizer_name, "organizer_contact": e.organizer_contact,
        "ai_description": e.ai_description, "ai_agenda": e.ai_agenda, "ai_outcomes": e.ai_outcomes,
        "status": e.status,
        "published_at": e.published_at.isoformat() if e.published_at else None,
        "cancelled_at": e.cancelled_at.isoformat() if e.cancelled_at else None,
        "created_at": e.created_at.isoformat(), "updated_at": e.updated_at.isoformat(),
    }
