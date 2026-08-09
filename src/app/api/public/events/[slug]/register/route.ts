import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-server";
import { createPaymentLink } from "@/lib/razorpay";
import { sendTicketEmail } from "@/lib/email";
import type { RegisterBody } from "@/types";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const supabase = await createAdminClient();

  // 1. Fetch event
  const { data: event, error: eventErr } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (eventErr || !event) {
    return NextResponse.json({ error: "Event not found or not published." }, { status: 404 });
  }

  if (event.approval_required) {
    return NextResponse.json({ error: "This event requires approval. Use the apply endpoint." }, { status: 400 });
  }

  // 2. Check capacity
  const { count } = await supabase
    .from("attendees")
    .select("*", { count: "exact", head: true })
    .eq("event_id", event.id)
    .in("status", ["registered", "checked_in"]);

  if ((count ?? 0) >= event.capacity) {
    return NextResponse.json({ error: "This event is full." }, { status: 409 });
  }

  // 3. Check plan attendee limits
  const { data: profile } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", event.user_id)
    .single();

  const planLimits: Record<string, number> = { lite: 25, pro: 100 };
  const limit = planLimits[profile?.plan ?? "lite"];
  if (limit && (count ?? 0) >= limit) {
    return NextResponse.json({ error: "Organizer's plan attendee limit reached." }, { status: 403 });
  }

  const body: RegisterBody = await req.json();
  if (!body.name || !body.email) {
    return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
  }

  // 4. Check for duplicate
  const { data: existing } = await supabase
    .from("attendees")
    .select("id, status")
    .eq("event_id", event.id)
    .eq("email", body.email.toLowerCase())
    .single();

  if (existing) {
    return NextResponse.json({ error: "You're already registered for this event." }, { status: 409 });
  }

  // 5. For invite-only events, verify email
  if (event.invite_only) {
    const { data: invite } = await supabase
      .from("event_invites")
      .select("id")
      .eq("event_id", event.id)
      .eq("email", body.email.toLowerCase())
      .single();

    if (!invite) {
      return NextResponse.json({ error: "This event is invite-only. Your email is not on the guest list." }, { status: 403 });
    }
  }

  // 6. Free event → register immediately
  if (!event.ticket_price || event.ticket_price === 0) {
    const { data: attendee, error: insertErr } = await supabase
      .from("attendees")
      .insert({
        event_id: event.id,
        name: body.name,
        email: body.email.toLowerCase(),
        phone: body.phone ?? null,
        status: "registered",
        payment_status: "paid",
        payment_amount: 0,
      })
      .select()
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    // Send ticket email
    try {
      await sendTicketEmail(attendee, event);
    } catch (e) {
      console.error("Email send failed:", e);
    }

    return NextResponse.json({
      message: "You're registered! Check your email for your ticket.",
      ticket_code: attendee.ticket_code,
    });
  }

  // 7. Paid event → create Razorpay payment link
  const { data: attendee, error: insertErr } = await supabase
    .from("attendees")
    .insert({
      event_id: event.id,
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone ?? null,
      status: "approved", // approved but not yet paid
      payment_status: "pending",
      payment_amount: event.ticket_price,
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  try {
    const paymentLink = await createPaymentLink({
      amount: event.ticket_price,
      description: `Ticket for ${event.title}`,
      customerName: body.name,
      customerEmail: body.email,
      customerPhone: body.phone,
      attendeeId: attendee.id,
      eventSlug: slug,
    });

    // Save payment link details
    await supabase
      .from("attendees")
      .update({
        payment_link_id: paymentLink.id,
        payment_link_url: paymentLink.short_url,
      })
      .eq("id", attendee.id);

    return NextResponse.json({
      message: "Redirecting to payment...",
      payment_url: paymentLink.short_url,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "Failed to create payment link." }, { status: 500 });
  }
}
