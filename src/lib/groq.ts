import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── Generate event details from a short prompt ──────────────
export async function generateEventDetails(prompt: string) {
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You are an expert event organizer helping creators set up events in India.
Given a brief description, output ONLY valid JSON with these exact fields:
{
  "title": "string (catchy, concise event title)",
  "description": "string (2-3 paragraph engaging description, markdown allowed)",
  "agenda": "string (bullet-point agenda with times, markdown)",
  "outcomes": ["array of 3-5 learning outcomes or takeaways"],
  "suggested_price": number (0 if free, otherwise INR amount like 499 or 999),
  "suggested_capacity": number (realistic for the event type),
  "tags": ["array of 3-5 relevant tags"]
}
Output ONLY the JSON object. No preamble, no markdown fences.`,
      },
      {
        role: "user",
        content: `Create event details for: "${prompt}"`,
      },
    ],
    max_tokens: 1024,
    temperature: 0.7,
  });

  const raw = completion.choices[0].message.content ?? "{}";
  try {
    return JSON.parse(raw);
  } catch {
    // Strip accidental fences
    const cleaned = raw.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  }
}

// ── Score an attendee application ────────────────────────────
export async function scoreApplication(
  eventTitle: string,
  eventDescription: string,
  applicationText: string,
  applicantName: string
) {
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You are an event organizer's AI assistant scoring attendee applications.
Output ONLY valid JSON:
{
  "score": number (0.0 to 10.0, one decimal),
  "summary": "string (2-3 sentences on fit, intent, background — be specific)",
  "tags": ["array of 1-3 labels like: High intent / Beginner / Returning attendee / Industry professional / Student"]
}
Be honest and helpful. A high score means great fit for the event.
Output ONLY JSON. No preamble.`,
      },
      {
        role: "user",
        content: `Event: "${eventTitle}"
Description: ${eventDescription?.slice(0, 300) ?? "Not provided"}

Applicant: ${applicantName}
Application: "${applicationText}"`,
      },
    ],
    max_tokens: 256,
    temperature: 0.4,
  });

  const raw = completion.choices[0].message.content ?? "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return JSON.parse(raw.replace(/```json|```/g, "").trim());
  }
}

// ── Generate reminder copy ────────────────────────────────────
export async function generateReminderCopy(
  eventTitle: string,
  eventDate: string,
  reminderType: "24h" | "2h" | "15min"
) {
  const timeLabel = { "24h": "24 hours", "2h": "2 hours", "15min": "15 minutes" }[reminderType];

  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You write friendly, warm email reminders for events in India. 
Output ONLY JSON: { "subject": "string", "body": "string (HTML-safe, no tags)" }`,
      },
      {
        role: "user",
        content: `Event: "${eventTitle}" on ${eventDate}. This reminder goes out ${timeLabel} before the event.`,
      },
    ],
    max_tokens: 400,
    temperature: 0.6,
  });

  const raw = completion.choices[0].message.content ?? "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return { subject: `Reminder: ${eventTitle} starts soon`, body: `Your event starts in ${timeLabel}!` };
  }
}

// ── Generate post-event follow-up email ──────────────────────
export async function generateFollowupEmail(
  eventTitle: string,
  organiserName: string
) {
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [
      {
        role: "system",
        content: `You write warm post-event thank-you and feedback request emails for Indian creators.
Output ONLY JSON: { "subject": "string", "body": "string (2 short paragraphs, plain text)" }`,
      },
      {
        role: "user",
        content: `Event: "${eventTitle}" by ${organiserName}. Write a follow-up email requesting feedback.`,
      },
    ],
    max_tokens: 400,
    temperature: 0.6,
  });

  const raw = completion.choices[0].message.content ?? "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return {
      subject: `Thanks for attending ${eventTitle}!`,
      body: `Thanks for attending! We'd love your feedback.`,
    };
  }
}
