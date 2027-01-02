import { toEventInputValue, fromEventInputValue } from "@/app/lib/event-zone";
import { DEFAULT_EVENT_LENGTH_MS, eventTimesError, shiftLocalDateTime } from "@/app/lib/event-time";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { isFree } from "@/app/lib/event-text";
import { normaliseWebLink } from "@/app/lib/links";
import { googleMapsUrl } from "@/app/lib/places";
import type { EventFields, MoreEventDates } from "@/app/lib/event";
import { MAX_DATES, latestRepeatDay, repeatDays } from "@/app/lib/event-repeat";
import type { ApiEvent, EventDate, EventDraftFields, EventInstance, EventNote, Repeat } from "@/app/types";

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
  /** The Google place that was picked, empty for one typed by hand. */
  placeId: string;
  room: string;
  address: string;
  directions: string;
  /** Null for an imported event whose post did not say. */
  pricing: "free" | "paid" | null;
  price: string;
  /** Where people buy a ticket, or register when it is free. */
  ticketUrl: string;
  /** For a free event: whether people have to register. */
  registers: boolean;
  /** When registration, or the ticket sale, opens and closes. Empty for no limit. */
  opensDay: string;
  opensTime: string;
  closesDay: string;
  closesTime: string;
  /** Whether each date of a repeating event opens in turn. Null until somebody says. */
  registrationPerDate: boolean | null;
  spots: string;
  notes: EventNote[];
  topics: string[];
  formats: string[];
  repeats: Repeat | "";
  /** The last day it may repeat on, `2027-01-15`, empty until one is picked. */
  repeatUntil: string;
  /** For `CUSTOM`, the dates to add to the first, soonest first. */
  customDates: EventDate[];
}

export type EventFormErrors = Partial<Record<keyof EventFormValues, string>>;

/** A day and a time as one `datetime-local` value, or empty while either is missing. */
export const joinDateTime = (day: string, time: string) => (day && time ? `${day}T${time}` : "");

/** The link as it is saved, or null for one that is not a web address. */
function signUpLink(typed: string): string | null {
  const link = normaliseWebLink(typed);
  return link && new URL(link).hostname.includes(".") ? link : null;
}

/** Whether the event has registration at all: a paid one does, a free one when the club says so. */
export const takesRegistration = ({ pricing, registers }: EventFormValues) =>
  pricing === "paid" || (pricing === "free" && registers);

/** When registration opens and closes, as the API takes it. */
function registrationDates(values: EventFormValues) {
  const at = (day: string, time: string) =>
    (takesRegistration(values) && fromEventInputValue(joinDateTime(day, time))?.toISOString()) || null;
  return {
    registrationOpensAt: at(values.opensDay, values.opensTime),
    registrationClosesAt: at(values.closesDay, values.closesTime),
  };
}

/** Whether the edit changes who can register, where or when. */
export function registrationChanged(values: EventFormValues, before: EventFormValues): boolean {
  const now = registrationDates(values);
  const was = registrationDates(before);
  return (
    values.registrationPerDate !== null ||
    now.registrationOpensAt !== was.registrationOpensAt ||
    now.registrationClosesAt !== was.registrationClosesAt
  );
}

/** What was picked, else what the event's dates do now, else what suits the way it repeats. */
export const opensPerDate = (
  { registrationPerDate, repeats }: EventFormValues,
  upNow?: boolean | null,
): boolean => registrationPerDate ?? upNow ?? (repeats !== "" && repeats !== "CUSTOM");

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
export function eventFormValues(
  event: ApiEvent | EventDraftFields | undefined,
  clubId: string,
  /** For a draft from Instagram, whose post may not say what it costs. */
  importedDraft = false,
): EventFormValues {
  const dayAndTime = (at: string | null | undefined) =>
    at ? toEventInputValue(new Date(at)).split("T") : ["", ""];
  const [endDay, endTime] = dayAndTime(event?.endTime);
  const [opensDay, opensTime] = dayAndTime(event?.registrationOpensAt);
  const [closesDay, closesTime] = dayAndTime(event?.registrationClosesAt);
  const price = event?.price?.trim() ?? "";
  // A draft may have the ticket link before the price.
  const paid = price !== "" ? !isFree({ price }) : Boolean(event?.ticketUrl);
  const imported = importedDraft || (event !== undefined && "sourceUrl" in event && Boolean(event.sourceUrl));
  const draft = event !== undefined && "repeatUntil" in event ? event : null;
  const [startDay, startTime] =
    !event?.dateTime && draft?.startDay ? [draft.startDay, ""] : dayAndTime(event?.dateTime);
  return {
    clubId: event !== undefined && "organizerId" in event ? event.organizerId : clubId,
    title: event?.title ?? "",
    description: event?.description ?? "",
    startDay,
    startTime,
    endDay,
    endTime,
    place: event?.location ?? "",
    placeId: event?.placeId ?? "",
    room: event?.room ?? "",
    address: event?.address ?? "",
    directions: event?.directions ?? "",
    pricing: paid ? "paid" : price === "" && imported ? null : "free",
    price: paid ? amountOf(price) : "",
    ticketUrl: event?.ticketUrl ?? "",
    registers: Boolean(event?.ticketUrl || event?.registrationOpensAt || event?.registrationClosesAt),
    opensDay,
    opensTime,
    closesDay,
    closesTime,
    registrationPerDate: draft?.registrationPerDate ?? null,
    spots: event?.capacity != null ? String(event.capacity) : "",
    notes: event?.goodToKnow ?? [],
    topics: event?.topics ?? [],
    formats: event?.formats ?? [],
    repeats: event?.repeats ?? "",
    repeatUntil: draft?.repeatUntil ?? "",
    customDates: (draft?.customDates ?? []).map(({ day, startTime, endTime }) => ({
      day,
      // The API adds seconds.
      startTime: startTime?.slice(0, 5) ?? null,
      endTime: endTime?.slice(0, 5) ?? null,
    })),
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

/** @param up the event being edited, which may be on several dates already */
export function validateEventForm(
  values: EventFormValues,
  up?: Pick<ApiEvent, "seriesId">,
): EventFormErrors {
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
  if (takesRegistration(values) && values.ticketUrl.trim() && !signUpLink(values.ticketUrl)) {
    errors.ticketUrl = `That is not a web address. Copy it from your ${values.pricing === "paid" ? "ticket" : "registration"} page.`;
  }
  Object.assign(errors, registrationErrors(values));
  if (values.spots.trim() && !/^[1-9]\d{0,5}$/.test(values.spots.trim())) {
    errors.spots = "Use a whole number, 1 or more.";
  }
  if (values.notes.some((note) => !note.title.trim() !== !note.text.trim())) {
    errors.notes = "Each fact needs both halves. Fill them in, or remove the fact.";
  }
  if (values.repeats === "CUSTOM") {
    const error = customDatesError(values, up);
    if (error) errors.customDates = error;
  } else if (values.repeats && values.startDay && !up?.seriesId) {
    if (!values.repeatUntil) errors.repeatUntil = "Pick the last date.";
    else if (values.repeatUntil > latestRepeatDay(values.startDay)) {
      errors.repeatUntil = "An event can repeat for up to a year.";
    } else if (repeatDays(values.repeats, values.startDay, values.repeatUntil).length < 2) {
      errors.repeatUntil = "Pick a later date, so it happens at least twice.";
    }
  }
  return errors;
}

const HALF_A_DATE = "Pick both a day and a time, or clear it.";

function registrationErrors(values: EventFormValues): EventFormErrors {
  if (!takesRegistration(values)) return {};
  const errors: EventFormErrors = halfRegistrationDates(values);
  if (values.pricing === "free" && !values.ticketUrl.trim() && !values.opensDay && !values.closesDay) {
    errors.ticketUrl = "Add the link or a date, so people know how to register.";
  }
  const opens = joinDateTime(values.opensDay, values.opensTime);
  const closes = joinDateTime(values.closesDay, values.closesTime);
  const end = joinDateTime(values.endDay, values.endTime);
  if (opens && end && opens >= end) errors.opensDay = "It has to open before the event ends.";
  if (opens && closes && closes <= opens) errors.closesDay = "It has to close after it opens.";
  else if (closes && end && closes > end) errors.closesDay = "It has to close before the event ends.";
  return errors;
}

function halfRegistrationDates(values: EventFormValues): EventFormErrors {
  const errors: EventFormErrors = {};
  if (!takesRegistration(values)) return errors;
  if (Boolean(values.opensDay) !== Boolean(values.opensTime)) errors.opensDay = HALF_A_DATE;
  if (Boolean(values.closesDay) !== Boolean(values.closesTime)) errors.closesDay = HALF_A_DATE;
  return errors;
}

function customDatesError(
  { customDates, startDay }: EventFormValues,
  up?: Pick<ApiEvent, "seriesId">,
): string | null {
  if (customDates.length === 0) return up?.seriesId ? null : "Pick at least one more date.";
  if (customDates.length >= MAX_DATES) return `An event can have up to ${MAX_DATES} dates.`;
  if (!startDay) return null;
  if (customDates.some(({ day }) => day === startDay)) {
    return "The first date is in the list too. Remove it there.";
  }
  if (!up && customDates.some(({ day }) => day < startDay)) {
    return "Some dates are before the first one. Remove them, or change when it starts.";
  }
  if (customDates.some(({ day }) => day > latestRepeatDay(startDay))) {
    return "The dates must be within a year of the first one.";
  }
  return null;
}

/** Only what a draft could not keep: everything else can wait until it is published. */
export function validateDraft(values: EventFormValues): EventFormErrors {
  const { clubId, spots } = validateEventForm(values);
  const errors: EventFormErrors = halfRegistrationDates(values);
  if (clubId) errors.clubId = clubId;
  if (spots) errors.spots = spots;
  if (values.startTime && !values.startDay) {
    errors.startDay = "Pick a day as well, so the draft can keep the time.";
  }
  if (Boolean(values.endDay) !== Boolean(values.endTime)) {
    errors.endDay = "Pick both a day and a time, so the draft can keep them.";
  }
  return errors;
}

/** The dates besides the first, as the API takes them. */
export function toMoreDates(values: EventFormValues, perDateNow?: boolean | null): MoreEventDates {
  const { repeats, repeatUntil, customDates } = values;
  const { registrationOpensAt, registrationClosesAt } = registrationDates(values);
  const custom = repeats === "CUSTOM";
  return {
    repeats: repeats || null,
    repeatUntil: (!custom && repeatUntil) || null,
    customDates: custom ? customDates : null,
    registrationPerDate:
      repeats && (registrationOpensAt || registrationClosesAt) ? opensPerDate(values, perDateNow) : null,
  };
}

/** Everything as typed. Only for values `validateDraft` has passed. */
export function toDraftFields(values: EventFormValues): EventDraftFields {
  const at = (day: string, time: string) =>
    fromEventInputValue(joinDateTime(day, time))?.toISOString() ?? null;
  const text = (value: string) => value.trim() || null;
  return {
    title: text(values.title),
    description: text(values.description),
    dateTime: at(values.startDay, values.startTime),
    endTime: at(values.endDay, values.endTime),
    location: text(values.place),
    placeId: values.placeId || null,
    room: text(values.room),
    address: text(values.address),
    directions: text(values.directions),
    price: text(priceText(values.pricing, values.price)),
    // Repaired when it can be, so that publishing sends a whole address.
    ticketUrl: takesRegistration(values) ? (signUpLink(values.ticketUrl) ?? text(values.ticketUrl)) : null,
    ...registrationDates(values),
    capacity: values.spots.trim() ? Number(values.spots) : null,
    goodToKnow: values.notes.filter((note) => note.title.trim() || note.text.trim()),
    topics: values.topics,
    formats: values.formats,
    ...toMoreDates(values),
    startDay: (!values.startTime && values.startDay) || null,
  };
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
    placeId: values.placeId || null,
    room: values.room,
    address: values.address,
    directions: values.directions,
    price: priceText(values.pricing, values.price),
    ticketUrl: (takesRegistration(values) && signUpLink(values.ticketUrl)) || "",
    ...registrationDates(values),
    registrationPerDate: opensPerDate(values),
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
  const { registrationOpensAt, registrationClosesAt } = registrationDates(values);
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
      mapUrl: googleMapsUrl({ name: values.place, address: values.address, placeId: values.placeId }),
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
    ticketUrl: takesRegistration(values) ? signUpLink(values.ticketUrl) : null,
    registrationOpensAt: registrationOpensAt ? new Date(registrationOpensAt) : null,
    registrationClosesAt: registrationClosesAt ? new Date(registrationClosesAt) : null,
  };
}
