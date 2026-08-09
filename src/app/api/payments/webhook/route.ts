import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-server";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { sendTicketEmail } from "@/lib/email";

// Disable body parsing — we need raw body for HMAC verification
export const runtime = "nodejs";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") ?? "";

  const isValid = await verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  const event = JSON.parse(rawBody);
  const eventType: string = event.event;

  if (eventType === "payment_link.paid") {
    const payload = event.payload?.payment_link?.entity;
    const paymentId: string = event.payload?.payment?.entity?.id;
    const attendeeId: string = payload?.notes?.attendee_id;

    if (!attendeeId) {
      return NextResponse.json({ error: "No attendee_id in notes." }, { status: 400 });
    }

    const supabase = await createAdminClient();

    // Fetch attendee + event
    const { data: attendee } = await supabase
      .from("attendees")
      .select("*, events(*)")
      .eq("id", attendeeId)
      .single();

    if (!attendee) {
      return NextResponse.json({ error: "Attendee not found." }, { status: 404 });
    }

    const dbEvent = (attendee as any).events;

    // Update attendee: registered + paid
    await supabase
      .from("attendees")
      .update({
        status: "registered",
        payment_id: paymentId,
        payment_status: "paid",
        payment_amount: payload?.amount ? payload.amount / 100 : dbEvent.ticket_price,
        payment_paid_at: new Date().toISOString(),
      })
      .eq("id", attendeeId);

    // Reload to get ticket_code (auto-assigned by trigger)
    const { data: updatedAttendee } = await supabase
      .from("attendees")
      .select("*")
      .eq("id", attendeeId)
      .single();

    if (updatedAttendee) {
      // Log analytics
      await supabase.from("analytics_events").insert({
        event_id: dbEvent.id,
        event_type: "payment_success",
      });

      // Send ticket email
      try {
        await sendTicketEmail(updatedAttendee, dbEvent);
      } catch (e) {
        console.error("Ticket email failed:", e);
      }
    }
  }

  if (eventType === "payment_link.cancelled" || eventType === "payment_link.expired") {
    const payload = event.payload?.payment_link?.entity;
    const attendeeId: string = payload?.notes?.attendee_id;

    if (attendeeId) {
      const supabase = await createAdminClient();
      await supabase
        .from("attendees")
        .update({ payment_status: "failed" })
        .eq("id", attendeeId);
    }
  }

  return NextResponse.json({ received: true });
}

// GET handler for Razorpay callback redirect
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const razorpayPaymentLinkStatus = searchParams.get("razorpay_payment_link_status");
  const attendeeId = searchParams.get("razorpay_payment_link_reference_id");

  if (razorpayPaymentLinkStatus === "paid" && attendeeId) {
    const supabase = await createAdminClient();
    const { data: attendee } = await supabase
      .from("attendees")
      .select("ticket_code")
      .eq("id", attendeeId)
      .single();

    if (attendee?.ticket_code) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_APP_URL}/ticket/${attendee.ticket_code}`
      );
    }
  }

  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}?payment=success`);
}
