import type { EventInstance } from "@/app/types";
import { formatEventClock, formatEventDay } from "@/app/lib/event-zone";

// The few ways the new design words an event, so a card, the hero and an
// invitation never disagree.

/** `Fri Jan 15, 10 PM` */
export const eventWhen = (event: Pick<EventInstance, "dateTime">) =>
  `${formatEventDay(event.dateTime)}, ${formatEventClock(event.dateTime)}`;

/**
 * The venue and the room. Without a room of its own, what follows the first
 * comma is one: `Trottier Building, Room 0100` was typed as a single line.
 */
export function placeOf(event: Pick<EventInstance, "location">): { place: string; room: string } {
  const { name, room } = event.location;
  if (room) return { place: name.trim(), room };
  const [place, ...rest] = name.split(",");
  return { place: place.trim(), room: rest.join(",").trim() };
}

/**
 * Where people sign up: here, for a ticket on the site that sells them, or for a
 * free event on a form of the club's own. The backend's `SignUp` agrees.
 */
export type SignUp = "here" | "ticket" | "registration";

export const signUpOf = (event: Pick<EventInstance, "ticketUrl" | "price">): SignUp =>
  !event.ticketUrl ? "here" : isFree(event) ? "registration" : "ticket";

/** What people say they did on the club's page. CampusVibe cannot see it. */
const SAID = { ticket: "have a ticket", registration: "registered" };

/**
 * Null when the club set no limit, which is most events, and when people sign up
 * elsewhere: only that page knows how many spots are left.
 */
export const spotsLeft = (event: Pick<EventInstance, "capacity" | "registered" | "ticketUrl">) =>
  event.capacity > 0 && !event.ticketUrl ? Math.max(0, event.capacity - event.registered) : null;

/** `47 going, 12 saved`. For an event with its own page to sign up on, how many say they did. */
export function turnout(
  { going, saved }: { going: number; saved?: number },
  { past = false, signUp = "here" }: { past?: boolean; signUp?: SignUp } = {},
): string {
  const verb =
    signUp !== "here"
      ? `${going === 1 ? "says" : "say"} they ${SAID[signUp]}`
      : past
        ? "went"
        : "going";
  const parts = [`${going.toLocaleString("en-US")} ${verb}`];
  if (saved !== undefined) parts.push(`${saved.toLocaleString("en-US")} saved`);
  return parts.join(", ");
}

/** Whether getting in costs nothing. A club that typed no price means free. */
export const isFree = (event: Pick<EventInstance, "price">) =>
  /^(free|\$?\s*0+([.,]0+)?\s*\$?)$/i.test(event.price.trim());

/**
 * Unbounded is a very wide face, so one size cannot fit both `Neon Frost` and a
 * twelve-word workshop title. Picks a class by length.
 */
export function titleSize(title: string, short: string, medium: string, long: string): string {
  if (title.length <= 16) return short;
  return title.length <= 36 ? medium : long;
}
