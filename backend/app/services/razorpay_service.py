"""Razorpay Payment Links integration — port of src/lib/razorpay.ts + webhook helpers."""
import base64
import hashlib
import hmac
import time

import httpx

from app.core.config import settings


def _auth_header() -> str:
    raw = f"{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}".encode()
    return "Basic " + base64.b64encode(raw).decode()


async def create_payment_link(
    *,
    amount: float,
    description: str,
    customer_name: str,
    customer_email: str,
    customer_phone: str | None = None,
    attendee_id: str,
    event_slug: str,
    expire_by: int | None = None,
) -> dict:
    """Create a Razorpay Payment Link (UPI-first). Amount in rupees."""
    body = {
        "amount": int(round(amount * 100)),  # paise
        "currency": "INR",
        "accept_partial": False,
        "description": description,
        "customer": {
            "name": customer_name,
            "email": customer_email,
            "contact": customer_phone,
        },
        "notify": {"sms": bool(customer_phone), "email": True},
        "reminder_enable": True,
        "notes": {"attendee_id": attendee_id, "event_slug": event_slug},
        "callback_url": f"{settings.APP_URL}/api/payments/webhook",
        "callback_method": "get",
        "expire_by": expire_by or int(time.time()) + 86400,
        "upi_link": True,
    }

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(
            "https://api.razorpay.com/v1/payment_links",
            json=body,
            headers={"Authorization": _auth_header()},
        )
        if resp.status_code >= 400:
            detail = resp.json().get("error", {}).get("description", "Failed to create payment link")
            raise RuntimeError(detail)
        return resp.json()


async def fetch_payment_link(link_id: str) -> dict:
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(
            f"https://api.razorpay.com/v1/payment_links/{link_id}",
            headers={"Authorization": _auth_header()},
        )
        resp.raise_for_status()
        return resp.json()


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode(), raw_body, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
