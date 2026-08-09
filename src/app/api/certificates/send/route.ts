import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { event_id } = await req.json();
  if (!event_id) return NextResponse.json({ error: "event_id required." }, { status: 400 });

  // Verify ownership
  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", event_id)
    .eq("user_id", user.id)
    .single();

  if (!event) return NextResponse.json({ error: "Event not found." }, { status: 404 });

  // Fetch all checked-in attendees
  const { data: attendees } = await supabase
    .from("attendees")
    .select("*")
    .eq("event_id", event_id)
    .eq("status", "checked_in")
    .is("certificate_issued_at", null);

  if (!attendees?.length) {
    return NextResponse.json({ message: "No eligible attendees (must be checked in)." });
  }

  let sent = 0;
  let failed = 0;

  for (const attendee of attendees) {
    try {
      const pdfBytes = await generateCertificate({
        attendeeName: attendee.name,
        eventTitle: event.title,
        eventDate: new Date(event.start_time).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        organizerName: event.organizer_name ?? "The Organizer",
      });

      // Upload to Supabase Storage
      const fileName = `${event_id}/${attendee.id}.pdf`;
      const { data: uploadData, error: uploadErr } = await supabase.storage
        .from("certificates")
        .upload(fileName, pdfBytes, {
          contentType: "application/pdf",
          upsert: true,
        });

      let certificateUrl = "";
      if (!uploadErr) {
        const { data: urlData } = supabase.storage.from("certificates").getPublicUrl(fileName);
        certificateUrl = urlData.publicUrl;
      }

      // Save certificate record
      await supabase.from("certificates").upsert({
        attendee_id: attendee.id,
        event_id: event_id,
        certificate_url: certificateUrl,
      });

      // Send email with PDF attached
      await resend.emails.send({
        from: "Lantern <noreply@uselantern.in>",
        to: attendee.email,
        subject: `Your certificate for ${event.title} 🏆`,
        html: `
          <div style="font-family:sans-serif;max-width:500px;margin:0 auto;padding:32px;background:#08080F;color:#f8f9fa;">
            <div style="color:#FF6B2B;font-size:24px;font-weight:800;margin-bottom:24px">🪔 Lantern</div>
            <h2 style="color:#f8f9fa">Congratulations, ${attendee.name}! 🏆</h2>
            <p style="color:#9ca3af">Thank you for attending <strong style="color:#f8f9fa">${event.title}</strong>.</p>
            <p style="color:#9ca3af">Your certificate of participation is attached to this email.</p>
            ${certificateUrl ? `<a href="${certificateUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B2B,#FFD166);color:#08080F;font-weight:700;padding:12px 24px;border-radius:10px;text-decoration:none;margin-top:16px">Download Certificate →</a>` : ""}
          </div>`,
        attachments: certificateUrl
          ? []
          : [
              {
                filename: `certificate-${attendee.name.replace(/\s+/g, "-").toLowerCase()}.pdf`,
                content: Buffer.from(pdfBytes).toString("base64"),
              },
            ],
      });

      // Mark certificate as issued
      await supabase
        .from("attendees")
        .update({ certificate_issued_at: new Date().toISOString() })
        .eq("id", attendee.id);

      sent++;
    } catch (e) {
      console.error(`Certificate failed for ${attendee.email}:`, e);
      failed++;
    }
  }

  return NextResponse.json({ sent, failed, total: attendees.length });
}

async function generateCertificate({
  attendeeName,
  eventTitle,
  eventDate,
  organizerName,
}: {
  attendeeName: string;
  eventTitle: string;
  eventDate: string;
  organizerName: string;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([842, 595]); // A4 landscape
  const { width, height } = page.getSize();

  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Dark background
  page.drawRectangle({
    x: 0, y: 0, width, height,
    color: rgb(0.031, 0.031, 0.059), // #08080F
  });

  // Flame accent top bar
  page.drawRectangle({
    x: 0, y: height - 8, width, height: 8,
    color: rgb(1, 0.42, 0.17), // #FF6B2B
  });
  page.drawRectangle({
    x: 0, y: 0, width, height: 8,
    color: rgb(1, 0.42, 0.17),
  });

  // Decorative border
  page.drawRectangle({
    x: 24, y: 24, width: width - 48, height: height - 48,
    borderColor: rgb(1, 0.42, 0.17),
    borderWidth: 1.5,
    opacity: 0,
    borderOpacity: 0.3,
  });

  // Lantern wordmark
  page.drawText("🪔 LANTERN", {
    x: 60, y: height - 60,
    size: 14, font: boldFont,
    color: rgb(1, 0.42, 0.17),
  });

  // "Certificate of Participation"
  page.drawText("CERTIFICATE OF PARTICIPATION", {
    x: width / 2 - 170, y: height - 100,
    size: 13, font: regularFont,
    color: rgb(0.42, 0.42, 0.54),
    characterSpacing: 4,
  });

  // Horizontal rule
  page.drawLine({
    start: { x: 60, y: height - 120 },
    end: { x: width - 60, y: height - 120 },
    color: rgb(1, 0.42, 0.17),
    thickness: 0.5,
    opacity: 0.3,
  });

  // "This certifies that"
  page.drawText("This certifies that", {
    x: width / 2 - 60, y: height - 165,
    size: 14, font: regularFont,
    color: rgb(0.61, 0.61, 0.71),
  });

  // Attendee name
  const nameSize = attendeeName.length > 20 ? 36 : 44;
  const nameWidth = boldFont.widthOfTextAtSize(attendeeName, nameSize);
  page.drawText(attendeeName, {
    x: width / 2 - nameWidth / 2,
    y: height - 225,
    size: nameSize, font: boldFont,
    color: rgb(0.973, 0.976, 0.98), // near white
  });

  // Underline
  page.drawLine({
    start: { x: width / 2 - nameWidth / 2 - 10, y: height - 240 },
    end: { x: width / 2 + nameWidth / 2 + 10, y: height - 240 },
    color: rgb(1, 0.82, 0.4),
    thickness: 1.5,
    opacity: 0.5,
  });

  // "has successfully participated in"
  page.drawText("has successfully participated in", {
    x: width / 2 - 105, y: height - 280,
    size: 14, font: regularFont,
    color: rgb(0.61, 0.61, 0.71),
  });

  // Event title
  const titleSize = eventTitle.length > 40 ? 20 : 26;
  const titleWidth = boldFont.widthOfTextAtSize(eventTitle, titleSize);
  page.drawText(eventTitle, {
    x: width / 2 - Math.min(titleWidth, width - 120) / 2,
    y: height - 325,
    size: titleSize, font: boldFont,
    color: rgb(1, 0.42, 0.17), // flame orange
    maxWidth: width - 120,
  });

  // Date
  page.drawText(`held on ${eventDate}`, {
    x: width / 2 - 80, y: height - 370,
    size: 13, font: regularFont,
    color: rgb(0.61, 0.61, 0.71),
  });

  // Bottom: organizer signature line
  page.drawLine({
    start: { x: 80, y: 120 },
    end: { x: 240, y: 120 },
    color: rgb(0.42, 0.42, 0.54),
    thickness: 1,
  });
  page.drawText(organizerName, {
    x: 80, y: 100,
    size: 12, font: boldFont,
    color: rgb(0.97, 0.97, 0.98),
  });
  page.drawText("Organizer", {
    x: 80, y: 84,
    size: 10, font: regularFont,
    color: rgb(0.61, 0.61, 0.71),
  });

  // Lantern seal (right)
  page.drawText("Issued via Lantern · uselantern.in", {
    x: width - 270, y: 95,
    size: 10, font: regularFont,
    color: rgb(0.42, 0.42, 0.54),
  });

  return pdfDoc.save();
}
