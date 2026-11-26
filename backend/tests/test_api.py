"""Lantern backend test suite — pytest + httpx against the FastAPI app.

Run: pytest (from backend/)
"""
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).parent.parent))

os.environ.setdefault("JWT_SECRET_KEY", "test-secret")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")

from app.main import app  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_signup_signin_flow(client):
    # Signup
    r = client.post(
        "/api/auth/signup",
        json={"email": "organizer@example.com", "password": "secret123", "name": "Test Organizer"},
    )
    assert r.status_code == 201, r.text
    token = r.json()["access_token"]
    assert token
    assert r.json()["user"]["email"] == "organizer@example.com"
    assert r.json()["user"]["plan"] == "lite"

    # Duplicate signup rejected
    r2 = client.post(
        "/api/auth/signup",
        json={"email": "organizer@example.com", "password": "secret123"},
    )
    assert r2.status_code == 409

    # Sign in
    r3 = client.post(
        "/api/auth/signin",
        json={"email": "organizer@example.com", "password": "secret123"},
    )
    assert r3.status_code == 200
    assert r3.json()["access_token"]

    # Wrong password
    r4 = client.post(
        "/api/auth/signin",
        json={"email": "organizer@example.com", "password": "wrongpass1"},
    )
    assert r4.status_code == 401

    # /me with token
    r5 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r5.status_code == 200
    assert r5.json()["email"] == "organizer@example.com"

    # /me without token
    r6 = client.get("/api/auth/me")
    assert r6.status_code == 401


def test_create_and_list_events(client):
    signup = client.post(
        "/api/auth/signup",
        json={"email": "creator@example.com", "password": "secret123", "name": "Creator"},
    )
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    r = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "React Workshop Mumbai",
            "event_type": "offline",
            "venue_name": "TechHub Mumbai",
            "start_time": "2026-12-01T10:00:00Z",
            "end_time": "2026-12-01T14:00:00Z",
            "ticket_price": 0,
            "capacity": 30,
            "approval_required": False,
            "invite_only": False,
        },
    )
    assert r.status_code == 201, r.text
    assert "slug" in r.json()

    # Lite plan: 2nd event blocked
    r2 = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Second Event",
            "start_time": "2026-12-02T10:00:00Z",
            "end_time": "2026-12-02T14:00:00Z",
        },
    )
    assert r2.status_code == 403

    # List
    r3 = client.get("/api/events", headers=headers)
    assert r3.status_code == 200
    assert len(r3.json()) == 1
    assert r3.json()[0]["title"] == "React Workshop Mumbai"

    # Get single
    event_id = r.json()["id"]
    r4 = client.get(f"/api/events/{event_id}", headers=headers)
    assert r4.status_code == 200
    assert r4.json()["title"] == "React Workshop Mumbai"

    # Patch (publish)
    r5 = client.patch(f"/api/events/{event_id}", headers=headers, json={"status": "published"})
    assert r5.status_code == 200
    assert r5.json()["status"] == "published"


def test_public_register_flow(client):
    signup = client.post(
        "/api/auth/signup",
        json={"email": "flow@example.com", "password": "secret123", "name": "Flow"},
    )
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ev = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Free Meetup",
            "start_time": "2026-12-05T18:00:00Z",
            "end_time": "2026-12-05T20:00:00Z",
            "ticket_price": 0,
            "capacity": 2,
        },
    )
    event_id = ev.json()["id"]
    client.patch(f"/api/events/{event_id}", headers=headers, json={"status": "published"})
    client.get("/api/events", headers=headers)
    slug = client.get(f"/api/events/{event_id}", headers=headers).json()["slug"]

    # Public register
    r = client.post(
        f"/api/public/events/{slug}/register",
        json={"name": "Asha", "email": "asha@example.com"},
    )
    assert r.status_code == 200, r.text
    ticket_code = r.json()["ticket_code"]
    assert ticket_code

    # Duplicate register blocked
    r2 = client.post(
        f"/api/public/events/{slug}/register",
        json={"name": "Asha", "email": "asha@example.com"},
    )
    assert r2.status_code == 409

    # Capacity full check
    client.post(f"/api/public/events/{slug}/register", json={"name": "B", "email": "b@example.com"})
    client.post(f"/api/public/events/{slug}/register", json={"name": "C", "email": "c@example.com"})
    r3 = client.post(
        f"/api/public/events/{slug}/register",
        json={"name": "Overflow", "email": "over@example.com"},
    )
    assert r3.status_code == 409

    # Ticket lookup
    r4 = client.get(f"/api/tickets/{ticket_code}")
    assert r4.status_code == 200
    assert r4.json()["attendee"]["name"] == "Asha"

    # Check-in (organizer)
    r5 = client.post(
        "/api/checkin",
        headers=headers,
        json={"ticket_code": ticket_code},
    )
    assert r5.status_code == 200
    assert r5.json()["success"] is True

    # Double check-in fails
    r6 = client.post("/api/checkin", headers=headers, json={"ticket_code": ticket_code})
    assert r6.json()["success"] is False


def test_apply_and_approve_flow(client):
    signup = client.post(
        "/api/auth/signup",
        json={"email": "approver@example.com", "password": "secret123", "name": "Approver"},
    )
    token = signup.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    ev = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": "Invite Workshop",
            "start_time": "2026-12-10T10:00:00Z",
            "end_time": "2026-12-10T16:00:00Z",
            "ticket_price": 0,
            "capacity": 20,
            "approval_required": True,
        },
    )
    event_id = ev.json()["id"]
    client.patch(f"/api/events/{event_id}", headers=headers, json={"status": "published"})
    slug = client.get(f"/api/events/{event_id}", headers=headers).json()["slug"]

    # Direct register should fail on approval-required events
    r = client.post(f"/api/public/events/{slug}/register", json={"name": "X", "email": "x@example.com"})
    assert r.status_code == 400

    # Apply
    r2 = client.post(
        f"/api/public/events/{slug}/apply",
        json={"name": "Kavya", "email": "kavya@example.com", "application_text": "I build React apps."},
    )
    assert r2.status_code == 200
    attendee_id = r2.json()["attendee_id"]

    # Approve
    r3 = client.post(f"/api/attendees/{attendee_id}/approve", headers=headers)
    assert r3.status_code == 200
    assert r3.json()["success"] is True

    # Re-approve fails
    r4 = client.post(f"/api/attendees/{attendee_id}/approve", headers=headers)
    assert r4.status_code == 400

    # Attendee is registered now (free event) with ticket code
    r5 = client.get(f"/api/attendees/{attendee_id}", headers=headers)
    assert r5.status_code == 200
    assert r5.json()["status"] == "registered"
