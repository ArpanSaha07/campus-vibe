import { eventPath } from "@/app/lib/event-path";
import { SITE_URL } from "@/app/lib/link-preview";
import { registrationWords } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

// Builds a Google Calendar "template" link — the prefilled new-event form that
// opens when the user clicks through. No API key, no OAuth, no backend: the
// whole event travels in the query string.
//
// Docs: https://support.google.com/calendar (Add to Calendar links)

const GOOGLE_CALENDAR_TEMPLATE = "https://calendar.google.com/calendar/render";

/**
 * Google's basic-format UTC stamp: 20261015T140000Z.
 *
 * toISOString() is already UTC, so this only strips the separators and the
 * milliseconds Google will not parse.
 */
function toUtcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}

export function buildGoogleCalendarUrl(
  event: EventInstance,
  organizerName: string,
  options: { timeZone?: string } = {},
): string {
  const { timeZone } = options;

  // Google requires a start/end pair and silently rejects a lone start. Every
  // event has a real end since V35; before that this assumed two hours.
  const start = event.dateTime;
  const end = event.endTime;

  // "Tech Conference | ACME Corp" — the pipe survives as %7C.
  const text = `${event.title} | ${organizerName}`;

  // Venue name and street address together: Google resolves the address, and
  // the name is what tells you which room you are walking to.
  const location = [event.location.name, event.location.room, event.location.address]
    .filter(Boolean)
    .join(", ");

  // encodeURIComponent — not URLSearchParams, which would encode spaces as "+"
  // rather than the %20 that is safe everywhere. `dates` is skipped because the
  // stamps are digits, "T", "Z" and "/", all already URL-safe, and Google's own
  // examples leave that slash bare.
  //
  // `ctz` stays absent unless a caller asks for it: the stamps above are UTC,
  // and naming a second timezone alongside them is what makes these links land
  // an hour off.
  return templateUrl([
    ["text", text],
    ["dates", `${toUtcStamp(start)}/${toUtcStamp(end)}`],
    ["details", event.details],
    ["location", location],
    ["ctz", timeZone],
  ]);
}

const OPENING_MS = 15 * 60_000;

/** A quarter of an hour for when registration opens, with the link to the event in it. */
export function buildOpeningCalendarUrl(event: EventInstance): string {
  const opens = event.registrationOpensAt!;
  return templateUrl([
    ["text", `${registrationWords(event).opens}: ${event.title}`],
    ["dates", `${toUtcStamp(opens)}/${toUtcStamp(new Date(opens.getTime() + OPENING_MS))}`],
    ["details", `${SITE_URL}${eventPath(event)}`],
  ]);
}

function templateUrl(fields: [name: string, value: string | undefined][]): string {
  const query = fields
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}=${name === "dates" ? value : encodeURIComponent(value!)}`);
  return [`${GOOGLE_CALENDAR_TEMPLATE}?action=TEMPLATE`, ...query].join("&");
}
