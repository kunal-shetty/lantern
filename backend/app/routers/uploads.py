"""Generic uploads (event posters) to Supabase Storage."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.services.storage_service import upload_to_bucket

router = APIRouter(prefix="/api/uploads", tags=["uploads"])


@router.post("/poster")
async def upload_poster(
    file: UploadFile,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload an event poster; returns the public URL."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(400, "File must be an image.")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image must be under 5MB.")

    ext = (file.filename or "poster").split(".")[-1].lower() or "png"
    path = f"{user.id}/{uuid.uuid4().hex}.{ext}"
    url = await upload_to_bucket("event-posters", path, data, file.content_type)
    if not url:
        raise HTTPException(500, "Upload failed.")
    return {"url": url}
