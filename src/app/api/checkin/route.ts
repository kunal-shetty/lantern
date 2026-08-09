import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import type { CheckinBody } from "@/types";

export async function POST(req: Request) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body: Partial<CheckinBody> = await req.json();
  const { ticket_code } = body;

  if (!ticket_code) {
    return NextResponse.json({ success: false, message: "Ticket code required." }, { status: 400 });
  }

  // Find attendee by ticket code
  const { data: attendee } = await supabase
    .from("attendees")
    .select("*, events(*)")
    .eq("ticket_code", ticket_code.trim().toUpperCase())
    .single();

  if (!attendee) {
    return NextResponse.json({
      success: false,
      message: "Invalid ticket. This code doesn't match any attendee.",
    });
  }

  const event = (attendee as any).events;

  // Verify the organizer owns this event
  if (event.user_id !== user.id) {
    return NextResponse.json({
      success: false,
      message: "This ticket is for a different event.",
    });
  }

  // Already checked in
  if (attendee.status === "checked_in") {
    return NextResponse.json({
      success: false,
      message: `Already checked in at ${new Date(attendee.checked_in_at!).toLocaleTimeString("en-IN")}.`,
      attendee: {
        name: attendee.name,
        event_title: event.title,
        ticket_code: attendee.ticket_code,
      },
    });
  }

  // Not yet registered / paid
  if (attendee.status !== "registered" || attendee.payment_status !== "paid") {
    // Allow free event attendees
    const isFree = !event.ticket_price || event.ticket_price === 0;
    if (!isFree) {
      return NextResponse.json({
        success: false,
        message: `Attendee status is "${attendee.status}" — payment may be incomplete.`,
      });
    }
  }

  // Mark checked in
  const { error } = await supabase
    .from("attendees")
    .update({
      status: "checked_in",
      checked_in_at: new Date().toISOString(),
    })
    .eq("id", attendee.id);

  if (error) {
    return NextResponse.json({ success: false, message: "Database error. Please try again." });
  }

  // Log analytics
  await supabase.from("analytics_events").insert({
    event_id: event.id,
    event_type: "qr_scan",
  });

  return NextResponse.json({
    success: true,
    message: "Checked in successfully!",
    attendee: {
      name: attendee.name,
      event_title: event.title,
      ticket_code: attendee.ticket_code,
    },
  });
}
