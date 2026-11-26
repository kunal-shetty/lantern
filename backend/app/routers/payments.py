"""Razorpay webhook + payment callback — port of api/payments/webhook."""
import json
from datetime import datetime

from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.models import AnalyticsEvent, Attendee, Event
from app.services.email_service import send_ticket_email
from app.services.razorpay_service import verify_webhook_signature
from app.utils import assign_ticket_code

router = APIRouter(prefix="/api/payments", tags=["payments"])


@router.post("/webhook")
async def webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw = await request.body()
    signature = request.headers.get("x-razorpay-signature", "")

    if not verify_webhook_signature(raw, signature):
        return JSONResponse(400, "Invalid signature.")

    event = json.loads(raw)
    event_type = event.get("event", "")
    payload = event.get("payload", {})

    if event_type == "payment_link.paid":
        link_entity = payload.get("payment_link", {}).get("entity", {})
        payment_entity = payload.get("payment", {}).get("entity", {})
        attendee_id = (link_entity.get("notes") or {}).get("attendee_id")
        if not attendee_id:
            return JSONResponse(400, "No attendee_id in notes.")

        result = await db.execute(
            select(Attendee, Event).join(Event, Attendee.event_id == Event.id).where(Attendee.id == attendee_id)
        )
        row = result.first()
        if not row:
            return JSONResponse(404, "Attendee not found.")
        attendee, db_event = row[0], row[1]

        attendee.status = "registered"
        attendee.payment_id = payment_entity.get("id")
        attendee.payment_status = "paid"
        attendee.payment_amount = (link_entity.get("amount") or 0) / 100 or float(db_event.ticket_price)
        attendee.payment_paid_at = datetime.utcnow()
        await assign_ticket_code(db, attendee)
        await db.flush()
        await db.refresh(attendee)

        db.add(AnalyticsEvent(event_id=db_event.id, event_type="payment_success"))
        try:
            await send_ticket_email(attendee, db_event)
        except Exception:
            pass

    elif event_type in ("payment_link.cancelled", "payment_link.expired"):
        link_entity = payload.get("payment_link", {}).get("entity", {})
        attendee_id = (link_entity.get("notes") or {}).get("attendee_id")
        if attendee_id:
            attendee = await db.get(Attendee, uuid.UUID(attendee_id))
            if attendee and attendee.payment_status == "pending":
                attendee.payment_status = "failed"
                await db.flush()

    return {"received": True}


@router.get("/callback")
async def payment_callback(request: Request, db: AsyncSession = Depends(get_db)):
    """GET callback Razorpay redirects the customer to after payment."""
    status = request.query_params.get("razorpay_payment_link_status")
    attendee_id = request.query_params.get("razorpay_payment_link_reference_id")

    if status == "paid" and attendee_id:
        result = await db.execute(
            select(Attendee).where(Attendee.id == attendee_id)
        )
        attendee = result.scalar_one_or_none()
        if attendee and attendee.ticket_code:
            return RedirectResponse(f"{settings.APP_URL}/ticket/{attendee.ticket_code}")

    return RedirectResponse(f"{settings.APP_URL}?payment=success")


def JSONResponse(status_code: int, content):
    from fastapi.responses import JSONResponse as _J

    return _J(status_code=status_code, content={"error": content})


import uuid  # noqa: E402
