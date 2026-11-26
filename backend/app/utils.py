"""Shared helpers."""
import random
import string

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import Attendee

# Unambiguous alphabet (no 0/O/1/I)
CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


async def assign_ticket_code(db: AsyncSession, attendee: Attendee) -> None:
    """Generate a unique 8-char ticket code (mirrors the DB trigger, but in app code
    so it works regardless of schema-level triggers)."""
    if attendee.ticket_code:
        return
    for _ in range(20):
        code = "".join(random.choices(CODE_ALPHABET, k=8))
        exists = await db.execute(select(Attendee.id).where(Attendee.ticket_code == code))
        if not exists.scalar_one_or_none():
            attendee.ticket_code = code
            return
    raise RuntimeError("Could not generate unique ticket code")
