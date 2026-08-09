import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { sendRejectionEmail } from "@/lib/email";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: attendee } = await supabase
    .from("attendees")
    .select("*, events(*)")
    .eq("id", id)
    .single();

  if (!attendee) return NextResponse.json({ error: "Attendee not found." }, { status: 404 });

  const event = (attendee as any).events;
  if (event.user_id !== user.id) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  await supabase
    .from("attendees")
    .update({ status: "rejected", rejected_at: new Date().toISOString() })
    .eq("id", id);

  try {
    await sendRejectionEmail(attendee, event);
  } catch {}

  return NextResponse.json({ success: true });
}
