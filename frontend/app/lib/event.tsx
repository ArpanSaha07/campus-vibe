import { apiFetch, ApiError } from "@/app/lib/api";
import { toEventCounts, toEventInstance, toMyEvent } from "@/app/lib/adapters";
import { PUBLIC_READ_CACHE } from "@/app/lib/cache";
import { nextOfEach } from "@/app/lib/event-repeat";
import { hasEnded } from "@/app/lib/event-time";
import type {
  ApiEvent,
  ApiEventCounts,
  ApiMyEvent,
  EventCounts,
  EventInstance,
  EventNote,
  EventParticipants,
  MyEvent,
  EventDate,
  Repeat,
} from "@/app/types";

export async function listEvents(): Promise<EventInstance[]> {
	const events = await apiFetch<ApiEvent[]>(`/api/v1/events`, PUBLIC_READ_CACHE.events);
	return events.map(toEventInstance);
}

/**
 * Events that have not ended yet, soonest first — typed in by clubs or
 * imported from their Instagram. What the homepage rows are built from.
 */
export async function listUpcomingEvents(): Promise<EventInstance[]> {
	const events = await apiFetch<ApiEvent[]>(`/api/v1/events?upcoming=true`, PUBLIC_READ_CACHE.events);
	// The backend left out what was over when it answered. That answer is cached,
	// and on a quiet site it can be much older than five minutes (BUG-086).
	const now = new Date();
	return events.map(toEventInstance).filter((event) => !hasEnded(event, now));
}

/**
 * The events a platform admin chose for the homepage, soonest first, a repeating
 * one once. Uncached, so a place just freed is seen.
 */
export async function listHomepageEvents(): Promise<EventInstance[]> {
	const events = await apiFetch<ApiEvent[]>("/api/v1/events?upcoming=true");
	return nextOfEach(events.map(toEventInstance).filter((event) => event.promoted));
}

/** Platform admins only. Every date of a repeating event goes together. */
export async function setOnHomepage(eventId: string, show: boolean): Promise<void> {
	await apiFetch<ApiEvent>(`/api/v1/events/${eventId}/homepage`, {
		method: show ? "PUT" : "DELETE",
		auth: true,
	});
}

/**
 * One club's events, filtered by the backend.
 *
 * The club dashboard used to fetch every event in the system and filter it in
 * the browser, which meant downloading the whole table to show one club's rows.
 */
export async function listEventsByClub(clubId: string): Promise<EventInstance[]> {
	const events = await apiFetch<ApiEvent[]>(
		`/api/v1/events?organizerId=${encodeURIComponent(clubId)}`,
		PUBLIC_READ_CACHE.events,
	);
	return events.map(toEventInstance);
}

/** The dates of one repeating event that are not over, soonest first. */
export async function listSeries(seriesId: string): Promise<EventInstance[]> {
	const events = await apiFetch<ApiEvent[]>(
		`/api/v1/events?seriesId=${encodeURIComponent(seriesId)}`,
		PUBLIC_READ_CACHE.events,
	);
	return events.map(toEventInstance);
}

/**
 * Get an event by its stored slug or a legacy numeric id.
 *
 * `null` means no such event, and is not an error — any id can be typed into
 * the address bar. Anything else still throws, so a 500 or an unreachable
 * backend stays an exception. The event page depends on that split: `null`
 * reaches notFound(), a throw reaches error.tsx. Mirrors getClubById.
 */
export async function getEvent(eventId: string): Promise<EventInstance | null> {
	const numeric = /^\d+$/.test(eventId);
	if (numeric) {
		if (eventId.length > 19 || BigInt(eventId) > BigInt("9223372036854775807")) return null;
	} else if (eventId.length > 47 || !/^[a-z0-9]+(?:-[a-z0-9]+)*-[a-z0-9]{6}$/.test(eventId)) {
		return null;
	}

	try {
		const path = numeric ? `/api/v1/events/${eventId}` : `/api/v1/events/by-slug/${eventId}`;
		let event = await apiFetch<ApiEvent>(
			path,
			PUBLIC_READ_CACHE.events,
		);
		if (!event.slug) event = await apiFetch<ApiEvent>(path, { cache: "no-store" });
		if (!event.slug) throw new Error("The event API has not been upgraded to support slugs");
		return toEventInstance(event);
	} catch (error) {
		if (error instanceof ApiError && error.status === 404) return null;
		throw error;
	}
}

/**
 * The signed-in user's saved + going events, for the My events page.
 *
 * One request serves all three tabs: the response carries each event plus the
 * user's relationship to it, so Going / Saved / Past are split client-side.
 */
export async function getMyEvents(): Promise<MyEvent[]> {
	const myEvents = await apiFetch<ApiMyEvent[]>(`/api/v1/users/me/events`, { auth: true });
	return myEvents.map(toMyEvent);
}

/** How many are going to each of a club's events and saved it. For its team only. */
export async function listEventCounts(clubId: string): Promise<EventCounts[]> {
	const counts = await apiFetch<ApiEventCounts[]>(
		`/api/v1/clubs/${encodeURIComponent(clubId)}/event-counts`,
		{ auth: true },
	);
	return counts.map(toEventCounts);
}

/** Who is going to one event. For the club's team only. */
export function getEventParticipants(eventId: string): Promise<EventParticipants> {
	return apiFetch<EventParticipants>(`/api/v1/events/${eventId}/participants`, { auth: true });
}

export async function saveEvent(eventId: string): Promise<void> {
	await apiFetch(`/api/v1/users/me/saved-events`, {
		method: "POST",
		body: JSON.stringify({ eventId }),
		auth: true,
	});
}

export function unsaveEvent(eventId: string): Promise<void> {
	return apiFetch(`/api/v1/users/me/saved-events/${eventId}`, {
		method: "DELETE",
		auth: true,
	});
}

/** Says the signed-in user is going. */
export async function rsvpToEvent(eventId: string): Promise<void> {
	await apiFetch(`/api/v1/users/me/rsvps`, {
		method: "POST",
		body: JSON.stringify({ eventId }),
		auth: true,
	});
}

export function cancelRsvp(eventId: string): Promise<void> {
	return apiFetch(`/api/v1/users/me/rsvps/${eventId}`, {
		method: "DELETE",
		auth: true,
	});
}

/** Asks for an email when registration opens. Saves the event too. */
export async function remindOfRegistration(eventId: string): Promise<void> {
	await apiFetch(`/api/v1/users/me/registration-reminders`, {
		method: "POST",
		body: JSON.stringify({ eventId }),
		auth: true,
	});
}

export function cancelRegistrationReminder(eventId: string): Promise<void> {
	return apiFetch(`/api/v1/users/me/registration-reminders/${eventId}`, {
		method: "DELETE",
		auth: true,
	});
}

/** What the create-event form collects. Mirrors the backend EventCreateRequest. */
export interface NewEvent {
  title: string;
  description: string;
  /** ISO-8601. The form collects `datetime-local`, which has no zone. */
  dateTime: string;
  /** ISO-8601, after dateTime and at most 14 days later. Required. */
  endTime: string;
  location: string;
  /** The Google place behind it, or null. Left out of an edit, it is cleared. */
  placeId: string | null;
  room: string;
  address: string;
  directions: string;
  price: string;
  /** Up to four, each with a heading and a text. */
  goodToKnow: EventNote[];
  /** The club putting it on — you must be able to manage it. */
  organizerId: string;
  capacity: number | null;
  /** Where people buy a ticket, or register when it is free. Empty to sign up here. */
  ticketUrl: string;
  /** ISO-8601, or null for no limit. */
  registrationOpensAt: string | null;
  registrationClosesAt: string | null;
  /** Whether the other dates each open in turn. In an edit, null leaves them as they are. */
  registrationPerDate: boolean | null;
  /** `interest_catalogue` slugs: what the event is about. */
  topics: string[];
  /** `event_formats` slugs: what kind of thing it is. */
  formats: string[];
  /** Null for an event that happens once. */
  repeats: Repeat | null;
  /** The last day it may repeat on, `2027-01-15`. */
  repeatUntil: string | null;
  /** The dates after the first, for `CUSTOM`. */
  customDates: EventDate[] | null;
}

/** The dates an event is on besides its own. */
export type MoreEventDates = Pick<NewEvent, "repeats" | "repeatUntil" | "customDates" | "registrationPerDate">;

/** Makes a change reach the later dates of a repeating event as well. */
const scope = (following: boolean) => (following ? "?following=true" : "");

/** An emptied field is sent as null, which clears it. */
const eventBody = <T extends EventFields>(event: T) => ({
  ...event,
  description: event.description.trim() || null,
  location: event.location.trim() || null,
  room: event.room.trim() || null,
  address: event.address.trim() || null,
  directions: event.directions.trim() || null,
  price: event.price.trim() || null,
  ticketUrl: event.ticketUrl.trim() || null,
});

/**
 * Creates an event and returns it.
 *
 * Authorisation is club-scoped rather than role-based: the backend checks
 * `canManageClub(organizerId)`, so the form must only offer clubs the signed-in
 * user actually manages. A 403 here means the club select offered something it
 * should not have.
 */
export async function createEvent(event: NewEvent): Promise<EventInstance> {
  const created = await apiFetch<ApiEvent>("/api/v1/events", {
    method: "POST",
    body: JSON.stringify(eventBody(event)),
    auth: true,
  });
  return toEventInstance(created);
}

/** What the edit form sends: everything but the club, which an event cannot change, and its other dates. */
export type EventFields = Omit<NewEvent, "organizerId" | "repeats" | "repeatUntil" | "customDates">;

/**
 * An event exactly as the API holds it, bypassing Next's data cache.
 *
 * For the edit form, which must not go through `toEventInstance`: that turns a
 * null location into "Location TBA", a null price into "Free" and a null
 * capacity into 0 — display values that would be saved back as real ones.
 * `null` means no such event, as with `getEvent`.
 */
export async function getEventForEdit(eventId: string): Promise<ApiEvent | null> {
  if (!/^\d+$/.test(eventId)) return null;
  try {
    return await apiFetch<ApiEvent>(`/api/v1/events/${eventId}`, { auth: true });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * Edits an event. `PUT /api/v1/events/{id}`, guarded by `canManageEvent`.
 *
 * Full replacement: an emptied description, location or price is sent as null
 * and clears the stored value, and so does an emptied capacity.
 */
export async function updateEvent(
  eventId: string,
  event: EventFields,
  following = false,
): Promise<EventInstance> {
  const updated = await apiFetch<ApiEvent>(`/api/v1/events/${eventId}${scope(following)}`, {
    method: "PUT",
    body: JSON.stringify(eventBody(event)),
    auth: true,
  });
  return toEventInstance(updated);
}

/** Puts an event that is up on more dates, with the photos it has. Never takes one away. */
export async function addEventDates(eventId: string, dates: MoreEventDates): Promise<void> {
  await apiFetch<ApiEvent>(`/api/v1/events/${eventId}/dates`, {
    method: "POST",
    body: JSON.stringify(dates),
    auth: true,
  });
}

/**
 * Deletes an event. A hard delete: its RSVPs and bookmarks go with it, which
 * the caller must say before asking (CEM-14 is not built).
 */
export async function deleteEvent(eventId: string, following = false): Promise<void> {
  await apiFetch<void>(`/api/v1/events/${eventId}${scope(following)}`, {
    method: "DELETE",
    auth: true,
  });
}

/**
 * Adds photos to an event. Multipart, part name `files`, matching
 * `EventController.uploadImages`; `apiFetch` leaves `Content-Type` to the
 * browser, which is the only thing that knows the boundary.
 *
 * Add-only: there is no endpoint that removes one. The first photo an event has
 * is the banner on its page.
 */
/** The most photos one event may hold, enforced by the backend too. */
export const MAX_EVENT_PHOTOS = 10;

/**
 * Removes one of an event's photos by its position, and returns the event as it
 * now stands. Positions shift afterwards, so the caller redraws from the result.
 */
export async function deleteEventImage(eventId: string, index: number): Promise<ApiEvent> {
  return apiFetch<ApiEvent>(`/api/v1/events/${eventId}/images/${index}`, {
    method: "DELETE",
    auth: true,
  });
}

/**
 * Makes one photo the event's banner by moving it to the first position — every
 * surface already draws the first photo as the banner, so the order *is* the
 * choice. Returns the event as it now stands.
 */
export async function setEventBanner(eventId: string, index: number): Promise<ApiEvent> {
  return apiFetch<ApiEvent>(`/api/v1/events/${eventId}/images/${index}/banner`, {
    method: "PUT",
    auth: true,
  });
}

export async function uploadEventImages(
  eventId: string,
  files: File[],
  following = false,
): Promise<void> {
  if (files.length === 0) return;
  const body = new FormData();
  files.forEach((file) => body.append("files", file));
  await apiFetch<void>(`/api/v1/events/${eventId}/images${scope(following)}`, {
    method: "POST",
    body,
    auth: true,
  });
}
