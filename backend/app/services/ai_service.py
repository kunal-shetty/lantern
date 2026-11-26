"""Groq AI service — port of src/lib/groq.ts (llama-3.3-70b-versatile)."""
import json
import re

from groq import AsyncGroq

from app.core.config import settings

client = AsyncGroq(api_key=settings.GROQ_MODEL and settings.GROQ_API_KEY)


async def _chat(system: str, user: str, max_tokens: int, temperature: float) -> str:
    completion = await client.chat.completions.create(
        model=settings.GROQ_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        max_tokens=max_tokens,
        temperature=temperature,
    )
    return completion.choices[0].message.content or "{}"


def _parse_json(raw: str) -> dict:
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        cleaned = re.sub(r"```json|```", "", raw).strip()
        return json.loads(cleaned)


async def generate_event_details(prompt: str) -> dict:
    raw = await _chat(
        """You are an expert event organizer helping creators set up events in India.
Given a brief description, output ONLY valid JSON with these exact fields:
{
  "title": "string (catchy, concise event title)",
  "description": "string (2-3 paragraph engaging description)",
  "agenda": "string (bullet-point agenda with times)",
  "outcomes": ["array of 3-5 learning outcomes"],
  "suggested_price": number (0 if free, otherwise INR like 499),
  "suggested_capacity": number,
  "tags": ["array of 3-5 relevant tags"]
}
Output ONLY the JSON object.""",
        f'Create event details for: "{prompt}"',
        max_tokens=1024,
        temperature=0.7,
    )
    return _parse_json(raw)


async def score_application(
    event_title: str, event_description: str, application_text: str, applicant_name: str
) -> dict:
    raw = await _chat(
        """You are an event organizer's AI assistant scoring attendee applications.
Output ONLY valid JSON:
{
  "score": number (0.0 to 10.0, one decimal),
  "summary": "string (2-3 sentences on fit)",
  "tags": ["array of 1-3 labels"]
}
Be honest and helpful. Output ONLY JSON.""",
        f'Event: "{event_title}"\nDescription: {event_description[:300]}\n\n'
        f'Applicant: {applicant_name}\nApplication: "{application_text}"',
        max_tokens=256,
        temperature=0.4,
    )
    return _parse_json(raw)


async def generate_reminder_copy(event_title: str, event_date: str, reminder_type: str) -> dict:
    label = {"24h": "24 hours", "2h": "2 hours", "15min": "15 minutes"}.get(reminder_type, reminder_type)
    try:
        raw = await _chat(
            'You write friendly email reminders for events in India. Output ONLY JSON: '
            '{ "subject": "string", "body": "string" }',
            f'Event: "{event_title}" on {event_date}. Reminder goes out {label} before.',
            max_tokens=400,
            temperature=0.6,
        )
        return _parse_json(raw)
    except Exception:
        return {"subject": f"Reminder: {event_title} starts soon", "body": f"Your event starts in {label}!"}


async def generate_followup_email(event_title: str, organizer_name: str) -> dict:
    try:
        raw = await _chat(
            'You write warm post-event follow-up emails for Indian creators. '
            'Output ONLY JSON: { "subject": "string", "body": "string (2 short paragraphs)" }',
            f'Event: "{event_title}" by {organizer_name}. Request feedback.',
            max_tokens=400,
            temperature=0.6,
        )
        return _parse_json(raw)
    except Exception:
        return {
            "subject": f"Thanks for attending {event_title}!",
            "body": "Thanks for attending! We'd love your feedback.",
        }
