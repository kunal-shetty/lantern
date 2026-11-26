"""AI endpoints — port of api/ai."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Attendee
from app.models.user import User
from app.schemas import AIRequest
from app.services.ai_service import (
    generate_event_details,
    generate_followup_email,
    generate_reminder_copy,
    score_application,
)

router = APIRouter(prefix="/api/ai", tags=["ai"])

OPEN_ACTIONS = {"generate_event", "generate_description"}


@router.post("")
async def ai(body: AIRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Plan gate: quantum / apex for most actions
    if user.plan not in ("quantum", "apex") and body.action not in OPEN_ACTIONS:
        raise HTTPException(403, "AI features require the Quantum plan or above.")

    ctx = body.context or {}

    try:
        if body.action in ("generate_event", "generate_description"):
            if not body.prompt:
                raise HTTPException(400, "Prompt required.")
            result = await generate_event_details(body.prompt)
            if body.action == "generate_description":
                return {"description": result.get("description")}
            return result

        if body.action == "score_application":
            event_title = ctx.get("event_title")
            applicant_name = ctx.get("applicant_name")
            application_text = ctx.get("application_text")
            if not event_title or not applicant_name or not application_text:
                raise HTTPException(400, "Missing context fields.")

            result = await score_application(
                event_title,
                ctx.get("event_description", ""),
                application_text,
                applicant_name,
            )
            attendee_id = ctx.get("attendee_id")
            if attendee_id:
                attendee = await db.get(Attendee, attendee_id)
                if attendee:
                    attendee.ai_fit_score = result.get("score")
                    attendee.ai_fit_summary = result.get("summary")
                    await db.flush()
            return result

        if body.action == "generate_reminder":
            if not ctx.get("event_title") or not ctx.get("reminder_type"):
                raise HTTPException(400, "Missing context.")
            return await generate_reminder_copy(
                ctx["event_title"], ctx.get("event_date", ""), ctx["reminder_type"]
            )

        if body.action == "generate_followup":
            if not ctx.get("event_title"):
                raise HTTPException(400, "Missing context.")
            return await generate_followup_email(ctx["event_title"], ctx.get("organizer_name", "the organizer"))

        raise HTTPException(400, "Unknown action.")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e) or "AI generation failed.")
