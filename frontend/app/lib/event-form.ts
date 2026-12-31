import { toEventInputValue, fromEventInputValue } from "@/app/lib/event-zone";
import { DEFAULT_EVENT_LENGTH_MS, eventTimesError, shiftLocalDateTime } from "@/app/lib/event-time";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { isFree } from "@/app/lib/event-text";
import { normaliseWebLink } from "@/app/lib/links";
import type { EventFields } from "@/app/lib/event";
import type { ApiEvent, EventInstance, EventNote } from "@/app/types";

// What the event form holds, and how it becomes an event. Kept apart from the
// screen so the rules can be tested without one.

export const MAX_NOTES = 4;
export const MAX_TAGS = 8;

export interface EventFormValues {
  clubId: string;
  title: string;
  description: string;
  /** `2027-01-15`, empty until one is picked. */
  startDay: string;
  /** `22:00`, empty until one is picked. */
  startTime: string;
  endDay: string;
  endTime: string;
  place: string;
  room: string;
  address: string;
  directions: string;
  /** Null for an imported event whose post did not say. */
  pricing: "free" | "paid" | null;
  price: string;
  /** Where the club sells the tickets. Only for a paid event. */
  ticketUrl: string;
  spots: string;
  notes: EventNote[];
  topics: string[];
  formats: string[];
}

export type EventFormErrors = Partial<Record<keyof EventFormValues, string>>;

/** A day and a time as one `datetime-local` value, or empty while either is missing. */
export const joinDateTime = (day: string, time: string) => (day && time ? `${day}T${time}` : "");

/** The link as it is saved, or null for one that is not a web address. */
function ticketLink(typed: string): string | null {
  const link = normaliseWebLink(typed);
  return link && new URL(link).hostname.includes(".") ? link : null;
}

/** What goes in the amount box: `$15` and `15$` are both `15`. */
const amountOf = (price: string) =>
  price.trim().replace(/^\$\s*/, "").replace(/^(\d+(?:[.,]\d+)?)\s*\$$/, "$1");

/** `15` is `$15`. Words, such as `Pay what you can`, stay as typed. */
export function priceText(pricing: EventFormValues["pricing"], amount: string): string {
  if (pricing === null) return "";
  if (pricing === "free") return "Free";
  const value = amountOf(amount);
  return /^\d/.test(value) ? `$${value}` : value;
}

/**
 * From the raw `ApiEvent`, never the adapted `EventInstance`: that one's display
 * values, such as `Location TBA`, would be saved back as real ones.
 */
export function eventFormValues(event: ApiEvent | undefined, clubId: string): EventFormValues {
  const [startDay, startTime] = event ? toEventInputValue(new Date(event.dateTime)).split("T") : ["", ""];
  const [endDay, endTime] = event ? toEventInputValue(new Date(event.endTime)).split("T") : ["", ""];
  const price = event?.price?.trim() ?? "";
  const paid = price !== "" && !isFree({ price });
  return {
    clubId: event?.organizerId ?? clubId,
    title: event?.title ?? "",
    description: event?.description ?? "",
    startDay,
    startTime,
    endDay,
    endTime,
    place: event?.location ?? "",
    room: event?.room ?? "",
    address: event?.address ?? "",
    directions: event?.directions ?? "",
    pricing: paid ? "paid" : price === "" && event?.sourceUrl ? null : "free",
    price: paid ? amountOf(price) : "",
    ticketUrl: event?.ticketUrl ?? "",
    spots: event?.capacity != null ? String(event.capacity) : "",
    notes: event?.goodToKnow ?? [],
    topics: event?.topics ?? [],
    formats: event?.formats ?? [],
  };
}

/** Two hours after the start, for an end nobody has picked yet. */
export function defaultEnd(startDay: string, startTime: string): { endDay: string; endTime: string } {
  const [endDay = "", endTime = ""] = shiftLocalDateTime(
    joinDateTime(startDay, startTime),
    DEFAULT_EVENT_LENGTH_MS,
  ).split("T");
  return { endDay, endTime };
}

export function validateEventForm(values: EventFormValues): EventFormErrors {
  const errors: EventFormErrors = {};
  if (!values.clubId) errors.clubId = "Pick the club that runs it.";
  if (!values.title.trim()) errors.title = "Give the event a title.";
  if (!values.description.trim()) errors.description = "Say what happens.";
  if (!values.startDay || !values.startTime) errors.startDay = "Pick a day and a time.";
  if (!values.endDay || !values.endTime) errors.endDay = "Pick a day and a time.";
  const times = eventTimesError(
    joinDateTime(values.startDay, values.startTime),
    joinDateTime(values.endDay, values.endTime),
  );
  if (times) errors.endDay = times;
  if (!values.place.trim()) errors.place = "Say where it is.";
  if (values.pricing === "paid" && !amountOf(values.price)) errors.price = "Say how much it costs.";
  if (values.pricing === "paid" && values.ticketUrl.trim() && !ticketLink(values.ticketUrl)) {
    errors.ticketUrl = "That is not a web address. Copy it from your ticket page.";
  }
  if (values.spots.trim() && !/^[1-9]\d{0,5}$/.test(values.spots.trim())) {
    errors.spots = "Use a whole number, 1 or more.";
  }
  if (values.notes.some((note) => !note.title.trim() !== !note.text.trim())) {
    errors.notes = "Each fact needs both halves. Fill them in, or remove the fact.";
  }
  return errors;
}

/** Only for values `validateEventForm` has passed. */
export function toEventFields(values: EventFormValues): EventFields {
  return {
    title: values.title.trim(),
    description: values.description,
    // Montreal time, where every event takes place, whatever zone this browser
    // is in, sent as an instant so the backend never guesses.
    dateTime: fromEventInputValue(joinDateTime(values.startDay, values.startTime))!.toISOString(),
    endTime: fromEventInputValue(joinDateTime(values.endDay, values.endTime))!.toISOString(),
    location: values.place,
    room: values.room,
    address: values.address,
    directions: values.directions,
    price: priceText(values.pricing, values.price),
    ticketUrl: (values.pricing === "paid" && ticketLink(values.ticketUrl)) || "",
    capacity: values.spots.trim() ? Number(values.spots) : null,
    goodToKnow: values.notes.filter((note) => note.title.trim() || note.text.trim()),
    topics: values.topics,
    formats: values.formats,
  };
}

/**
 * The event as it would show, for the preview. Without a start or an end there
 * is nothing to print, so `now` stands in and the caller leaves the time out.
 */
export function previewEvent(
  values: EventFormValues,
  organizerName: string,
  images: string[],
  now: Date,
): EventInstance {
  const start = fromEventInputValue(joinDateTime(values.startDay, values.startTime)) ?? now;
  return {
    eventId: "",
    slug: "",
    title: values.title.trim() || "Your event",
    details: values.description,
    dateTime: start,
    endTime:
      fromEventInputValue(joinDateTime(values.endDay, values.endTime)) ??
      new Date(start.getTime() + DEFAULT_EVENT_LENGTH_MS),
    createdAt: now,
    location: {
      name: values.place.trim() || "Place",
      room: values.room.trim(),
      address: values.address.trim(),
      mapUrl: "",
      locationDetails: values.directions.trim(),
    },
    price: priceText(values.pricing, values.price),
    organizer: values.clubId,
    organizerName,
    followers: 0,
    images: images.length > 0 ? images : [FALLBACK_EVENT_IMAGE],
    promoted: false,
    capacity: Number(values.spots) || 0,
    registered: 0,
    topics: values.topics,
    formats: values.formats,
    goodToKnow: values.notes.filter((note) => note.title.trim() && note.text.trim()),
  };
}
