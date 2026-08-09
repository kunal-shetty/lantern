import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { generateSlug } from "@/lib/utils";
import type { CreateEventBody } from "@/types";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body: CreateEventBody = await req.json();

  // Check plan limits
  const { data: profile } = await supabase.from("profiles").select("plan").eq("id", user.id).single();
  if (profile?.plan === "lite") {
    const { count } = await supabase
      .from("events")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) >= 1) {
      return NextResponse.json({ error: "Lite plan is limited to 1 event. Upgrade to Pro." }, { status: 403 });
    }
  }

  const slug = generateSlug(body.title) + "-" + Date.now().toString(36);

  const { data, error } = await supabase
    .from("events")
    .insert({ ...body, user_id: user.id, slug, status: "draft" })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
