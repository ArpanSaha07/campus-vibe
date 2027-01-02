import { toClub, toEventInstance } from "@/app/lib/adapters";
import type { ApiClub, ApiEvent, Club, EventInstance } from "@/app/types";

/** An event as the pages get it: two hours long, with the rest filled in. */
export function makeEvent(id: number, dateTime: string, over: Partial<ApiEvent> = {}): EventInstance {
  return toEventInstance({
    id,
    slug: `event-${id}-abc123`,
    title: `Event ${id}`,
    description: null,
    dateTime,
    endTime: new Date(new Date(dateTime).getTime() + 2 * 3_600_000).toISOString(),
    createdAt: "2026-09-01T00:00:00Z",
    location: "Lower Field",
    price: "Free",
    organizerId: "ssmu",
    organizerName: "SSMU Events",
    followers: 0,
    images: [],
    promoted: false,
    capacity: null,
    registered: 0,
    topics: [],
    formats: [],
    sourceUrl: null,
    room: null,
    address: null,
    directions: null,
    goodToKnow: [],
    ticketUrl: null,
    registrationOpensAt: null,
    registrationClosesAt: null,
    placeId: null,
    seriesId: null,
    repeats: null,
    ...over,
  });
}

export function makeClub(id: string, name: string, category: string | null = null): Club {
  return toClub({
    id,
    name,
    description: null,
    followers: 0,
    logo: null,
    socialLinks: null,
    featured: false,
    images: [],
    createdAt: "2026-09-01T00:00:00Z",
    category,
    interests: [],
  } satisfies ApiClub);
}
