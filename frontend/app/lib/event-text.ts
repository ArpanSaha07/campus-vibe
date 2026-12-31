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

/** Null when the club set no limit, which is most events. */
export const spotsLeft = (event: Pick<EventInstance, "capacity" | "registered">) =>
  event.capacity > 0 ? Math.max(0, event.capacity - event.registered) : null;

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
