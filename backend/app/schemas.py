from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field

# ------------------------------------------------------------------
# Auth
# ------------------------------------------------------------------


class SignUpRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    name: str | None = None


class SignInRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserOut(BaseModel):
    id: UUID
    email: str
    name: str | None
    avatar_url: str | None
    phone: str | None
    bio: str | None
    plan: str
    onboarding_completed: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ProfileUpdate(BaseModel):
    name: str | None = None
    avatar_url: str | None = None
    phone: str | None = None
    bio: str | None = None
    onboarding_completed: bool | None = None


# ------------------------------------------------------------------
# Events
# ------------------------------------------------------------------

EventType = Literal["offline", "online", "hybrid"]


class EventCreate(BaseModel):
    title: str
    description: str | None = None
    event_type: EventType = "offline"
    venue_name: str | None = None
    venue_address: str | None = None
    meeting_url: str | None = None
    meeting_platform: Literal["zoom", "meet", "teams", "other"] | None = None
    start_time: datetime
    end_time: datetime
    timezone: str = "Asia/Kolkata"
    ticket_price: float = 0
    capacity: int = 50
    approval_required: bool = False
    invite_only: bool = False
    organizer_name: str | None = None
    organizer_contact: str | None = None
    tags: list[str] | None = None
    poster_url: str | None = None


class EventUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    event_type: EventType | None = None
    venue_name: str | None = None
    venue_address: str | None = None
    venue_lat: float | None = None
    venue_lng: float | None = None
    meeting_url: str | None = None
    meeting_platform: Literal["zoom", "meet", "teams", "other"] | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    timezone: str | None = None
    ticket_price: float | None = None
    capacity: int | None = None
    approval_required: bool | None = None
    invite_only: bool | None = None
    organizer_name: str | None = None
    organizer_contact: str | None = None
    tags: list[str] | None = None
    poster_url: str | None = None
    status: Literal["draft", "published", "cancelled", "completed"] | None = None


class EventOut(BaseModel):
    class Config:
        from_attributes = True


# ------------------------------------------------------------------
# Attendees / registration
# ------------------------------------------------------------------


class RegisterBody(BaseModel):
    name: str
    email: EmailStr
    phone: str | None = None


class ApplyBody(RegisterBody):
    application_text: str


class AttendeeOut(BaseModel):
    class Config:
        from_attributes = True


class CheckinBody(BaseModel):
    ticket_code: str


class CheckinResult(BaseModel):
    success: bool
    message: str
    attendee: dict[str, Any] | None = None


# ------------------------------------------------------------------
# AI
# ------------------------------------------------------------------

AIAction = Literal["generate_event", "generate_reminder", "generate_followup", "score_application", "generate_description"]


class AIRequest(BaseModel):
    action: AIAction
    prompt: str | None = None
    context: dict[str, Any] | None = None


# ------------------------------------------------------------------
# Misc
# ------------------------------------------------------------------


class AnalyticsBody(BaseModel):
    event_id: UUID
    event_type: str
    session_id: str | None = None
    referrer: str | None = None


TokenResponse.model_rebuild()
