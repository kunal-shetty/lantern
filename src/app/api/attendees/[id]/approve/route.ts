import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { createPaymentLink } from "@/lib/razorpay";
import { sendApprovalEmail, sendTicketEmail } from "@/lib/email";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Fetch attendee + event, verify ownership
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

  if (attendee.status !== "waitlisted") {
    return NextResponse.json({ error: `Attendee is already ${attendee.status}.` }, { status: 400 });
  }

  // Update status to approved
  await supabase
    .from("attendees")
    .update({ status: "approved", approved_at: new Date().toISOString() })
    .eq("id", id);

  let paymentLinkUrl: string | undefined;

  if (!event.ticket_price || event.ticket_price === 0) {
    // Free event: mark as registered immediately
    await supabase
      .from("attendees")
      .update({ status: "registered", payment_status: "paid", payment_amount: 0 })
      .eq("id", id);

    // Reload attendee for email
    const { data: updated } = await supabase.from("attendees").select("*").eq("id", id).single();
    try {
      await sendTicketEmail(updated!, event);
    } catch {}
  } else {
    // Paid event: create payment link
    try {
      const paymentLink = await createPaymentLink({
        amount: event.ticket_price,
        description: `Ticket for ${event.title}`,
        customerName: attendee.name,
        customerEmail: attendee.email,
        customerPhone: attendee.phone ?? undefined,
        attendeeId: id,
        eventSlug: event.slug,
      });

      paymentLinkUrl = paymentLink.short_url;

      await supabase
        .from("attendees")
        .update({
          payment_link_id: paymentLink.id,
          payment_link_url: paymentLink.short_url,
        })
        .eq("id", id);
    } catch (e: any) {
      console.error("Payment link creation failed:", e);
    }
  }

  try {
    await sendApprovalEmail(attendee, event, paymentLinkUrl);
  } catch {}

  return NextResponse.json({
    success: true,
    payment_link_url: paymentLinkUrl ?? null,
  });
}
