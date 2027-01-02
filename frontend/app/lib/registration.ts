import { signUpOf } from "@/app/lib/event-text";
import { hasEnded } from "@/app/lib/event-time";
import { formatEventClock, formatEventDay } from "@/app/lib/event-zone";
import type { EventInstance } from "@/app/types";

// When people can register for an event, or buy its tickets. The backend's
// `RegistrationWindow` agrees.

type Registered = Pick<EventInstance, "registrationOpensAt" | "registrationClosesAt">;

export type RegistrationStatus = "upcoming" | "open" | "closed";

/** An event without dates is open until it is over, which is what `open` is here too. */
export function registrationOf(event: Registered, now: Date = new Date()): RegistrationStatus {
  const { registrationOpensAt: opens, registrationClosesAt: closes } = event;
  if (opens && opens > now) return "upcoming";
  return closes && closes <= now ? "closed" : "open";
}

/** Whether the club said when people can register. */
export const hasRegistrationDates = (event: Registered) =>
  Boolean(event.registrationOpensAt || event.registrationClosesAt);

/** How many asked for a reminder, while it is still to come. */
export const waitingFor = (event: Registered, counts?: { reminders?: number }) =>
  registrationOf(event) === "upcoming" ? (counts?.reminders ?? 0) : 0;

/** `Fri Jan 15, 12 PM` */
export const registrationWhen = (at: Date) => `${formatEventDay(at)}, ${formatEventClock(at)}`;

const WORDS = {
  registration: {
    opens: "Registration opens",
    open: "Registration is open",
    closes: "Registration closes",
    closed: "Registration is closed",
  },
  ticket: {
    opens: "Tickets on sale",
    open: "Tickets are on sale",
    closes: "Ticket sale ends",
    closed: "Ticket sale has ended",
  },
};

export const registrationWords = (event: Pick<EventInstance, "ticketUrl" | "price">) =>
  WORDS[signUpOf(event) === "ticket" ? "ticket" : "registration"];

/** A closing date this near is worth a line on a card. */
const CLOSES_SOON_MS = 48 * 3_600_000;

/** One line for a card: not open yet, or about to close. Null when there is nothing to hurry for. */
export function registrationNote(event: EventInstance, now: Date = new Date()): string | null {
  if (hasEnded(event, now)) return null;
  const words = registrationWords(event);
  const { registrationOpensAt: opens, registrationClosesAt: closes } = event;
  const status = registrationOf(event, now);
  if (status === "upcoming") return `${words.opens} ${registrationWhen(opens!)}`;
  return status === "open" && closes && closes.getTime() - now.getTime() <= CLOSES_SOON_MS
    ? `${words.closes} ${registrationWhen(closes)}`
    : null;
}
