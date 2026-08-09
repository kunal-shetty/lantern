import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase-server";
import { formatEventDateTime, formatCurrency, getEventTypeLabel } from "@/lib/utils";
import PublicEventClient from "./PublicEventClient";
import type { Event } from "@/types";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: event } = await supabase
    .from("events")
    .select("title, description, poster_url")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!event) return { title: "Event not found" };

  return {
    title: event.title,
    description: event.description?.slice(0, 160) ?? `Join ${event.title} on Lantern.`,
    openGraph: {
      images: event.poster_url ? [event.poster_url] : [],
    },
  };
}

export default async function PublicEventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!event) notFound();

  // Count registrations
  const { count: registeredCount } = await supabase
    .from("attendees")
    .select("*", { count: "exact", head: true })
    .eq("event_id", event.id)
    .in("status", ["registered", "checked_in"]);

  // Track page view (fire and forget)
  supabase.from("analytics_events").insert({
    event_id: event.id,
    event_type: "page_view",
  }).then(() => {});

  return (
    <PublicEventClient
      event={event as Event}
      registeredCount={registeredCount ?? 0}
    />
  );
}
