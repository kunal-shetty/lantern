import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const supabase = await createAdminClient();

  const { data: attendee, error } = await supabase
    .from("attendees")
    .select("*, events(*)")
    .eq("ticket_code", code.toUpperCase())
    .single();

  if (error || !attendee) {
    return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  }

  const event = (attendee as any).events;

  // Don't expose meeting_url unless paid/registered
  const safeEvent = {
    ...event,
    meeting_url:
      attendee.payment_status === "paid" || event.ticket_price === 0
        ? event.meeting_url
        : null,
  };

  return NextResponse.json({ attendee, event: safeEvent });
}
