import { notFound } from "next/navigation";
import { API_BASE_URL, analyticsApi } from "@/lib/api";
import PublicEventClient from "./PublicEventClient";
import type { Event } from "@/types";

interface PublicEventResponse extends Event {
  registered_count: number;
}

async function fetchPublicEvent(slug: string): Promise<PublicEventResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/public/events/${slug}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await fetchPublicEvent(slug);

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

  const event = await fetchPublicEvent(slug);
  if (!event) notFound();

  const registeredCount = event.registered_count ?? 0;

  // Track page view (fire and forget)
  try {
    analyticsApi.track(event.id, "page_view").catch(() => {});
  } catch {}

  return (
    <PublicEventClient
      event={event as Event}
      registeredCount={registeredCount ?? 0}
    />
  );
}
