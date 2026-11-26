"""Supabase Storage uploads (posters / certificates) — the only remaining Supabase usage."""
import base64
import httpx

from app.core.config import settings


async def upload_to_bucket(bucket: str, path: str, data: bytes, content_type: str) -> str | None:
    """Upload bytes to Supabase Storage and return the public URL (None on failure)."""
    url = f"{settings.SUPABASE_URL}/storage/v1/object/{bucket}/{path}"
    headers = {
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": content_type,
        "x-upsert": "true",
    }
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(url, content=data, headers=headers)
            if resp.status_code >= 400:
                return None
        return f"{settings.SUPABASE_URL}/storage/v1/object/public/{bucket}/{path}"
    except Exception:
        return None


async def upload_certificate(event_id: str, attendee_id: str, pdf_bytes: bytes) -> str | None:
    return await upload_to_bucket(
        settings.SUPABASE_STORAGE_BUCKET_CERTIFICATES,
        f"{event_id}/{attendee_id}.pdf",
        pdf_bytes,
        "application/pdf",
    )
