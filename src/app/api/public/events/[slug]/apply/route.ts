import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-server";
import type { ApplyBody } from "@/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const supabase = await createAdminClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  if (!event.approval_required) {
    return NextResponse.json({ error: "This event does not require an application." }, { status: 400 });
  }

  const body: ApplyBody = await req.json();
  if (!body.name || !body.email || !body.application_text) {
    return NextResponse.json({ error: "Name, email, and application are required." }, { status: 400 });
  }

  // Check duplicate
  const { data: existing } = await supabase
    .from("attendees")
    .select("id, status")
    .eq("event_id", event.id)
    .eq("email", body.email.toLowerCase())
    .single();

  if (existing) {
    const msg =
      existing.status === "waitlisted"
        ? "You've already applied. The organizer will review your application soon."
        : existing.status === "rejected"
        ? "Your previous application was not approved for this event."
        : "You're already registered for this event.";
    return NextResponse.json({ error: msg }, { status: 409 });
  }

  const { data: attendee, error } = await supabase
    .from("attendees")
    .insert({
      event_id: event.id,
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone ?? null,
      application_text: body.application_text,
      status: "waitlisted",
      payment_status: "pending",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Background: auto-score with AI if quantum/apex plan
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", event.user_id)
    .single();

  if (profile?.plan === "quantum" || profile?.plan === "apex") {
    // Fire and forget — don't block the response
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "score_application",
        context: {
          event_title: event.title,
          event_description: event.description,
          applicant_name: body.name,
          application_text: body.application_text,
          attendee_id: attendee.id,
        },
      }),
    }).catch(() => {});
  }

  return NextResponse.json({
    message: "Your application has been submitted! The organizer will review it and notify you by email.",
    attendee_id: attendee.id,
  });
}
