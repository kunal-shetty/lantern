import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import {
  generateEventDetails,
  scoreApplication,
  generateReminderCopy,
  generateFollowupEmail,
} from "@/lib/groq";
import { createAdminClient } from "@/lib/supabase-server";
import type { AIRequestBody } from "@/types";

export async function POST(req: Request) {
  const body: AIRequestBody = await req.json();
  const { action, prompt, context } = body;

  // Most AI actions require auth; score_application can be called internally
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  // Check plan for AI features (quantum / apex)
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("plan")
      .eq("id", user.id)
      .single();

    const aiEnabled = profile?.plan === "quantum" || profile?.plan === "apex";
    // generate_event is available to all plans (lite feature to onboard)
    const openActions = ["generate_event", "generate_description"];

    if (!aiEnabled && !openActions.includes(action)) {
      return NextResponse.json(
        { error: "AI features require the Quantum plan or above." },
        { status: 403 }
      );
    }
  }

  try {
    switch (action) {
      case "generate_event": {
        if (!prompt) return NextResponse.json({ error: "Prompt required." }, { status: 400 });
        const result = await generateEventDetails(prompt);
        return NextResponse.json(result);
      }

      case "generate_description": {
        if (!prompt) return NextResponse.json({ error: "Prompt required." }, { status: 400 });
        const result = await generateEventDetails(prompt);
        return NextResponse.json({ description: result.description });
      }

      case "score_application": {
        const { event_title, event_description, applicant_name, application_text, attendee_id } =
          context as Record<string, string>;

        if (!event_title || !applicant_name || !application_text) {
          return NextResponse.json({ error: "Missing context fields." }, { status: 400 });
        }

        const result = await scoreApplication(
          event_title,
          event_description ?? "",
          application_text,
          applicant_name
        );

        // Persist score if attendee_id provided
        if (attendee_id) {
          const admin = await createAdminClient();
          await admin
            .from("attendees")
            .update({
              ai_fit_score: result.score,
              ai_fit_summary: result.summary,
            })
            .eq("id", attendee_id);
        }

        return NextResponse.json(result);
      }

      case "generate_reminder": {
        const { event_title, event_date, reminder_type } = context as Record<string, string>;
        if (!event_title || !reminder_type) {
          return NextResponse.json({ error: "Missing context." }, { status: 400 });
        }
        const result = await generateReminderCopy(
          event_title,
          event_date ?? "",
          reminder_type as "24h" | "2h" | "15min"
        );
        return NextResponse.json(result);
      }

      case "generate_followup": {
        const { event_title, organizer_name } = context as Record<string, string>;
        if (!event_title) {
          return NextResponse.json({ error: "Missing context." }, { status: 400 });
        }
        const result = await generateFollowupEmail(event_title, organizer_name ?? "the organizer");
        return NextResponse.json(result);
      }

      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (e: any) {
    console.error("AI error:", e);
    return NextResponse.json({ error: e.message ?? "AI generation failed." }, { status: 500 });
  }
}
