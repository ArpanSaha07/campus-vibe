import { addDays, startOfDay } from "@/app/lib/my-events";
import { eventCalendarDay } from "@/app/lib/event-zone";
import type { EventInstance } from "@/app/types";

// The Events page lists events under their days. A day is a campus calendar
// day, held as midnight in this process's zone, the way `eventCalendarDay`
// gives it. The clock is always passed in, so server and browser agree.

/** How many days get a tile. Later ones are reached through the calendar. */
export const AGENDA_TILES = 10;

const pad = (n: number) => String(n).padStart(2, "0");

/** `2027-01-15`, for the address bar and for comparing days. */
export const dayKey = (day: Date) =>
  `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;

/** The day a key names, or null for anything that is not a real day. */
export function dayFromKey(key: string | null): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? "");
  if (!match) return null;
  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dayKey(day) === key ? day : null;
}

/** The day an event is listed under. One that began earlier and still runs is on today. */
export function agendaDay(event: EventInstance, today: Date): Date {
  const start = eventCalendarDay(event.dateTime);
  return start < today ? startOfDay(today) : start;
}

export type AgendaDay = { key: string; day: Date; events: EventInstance[] };

/** Events under their days, soonest day first, in the order they came within a day. */
export function groupByAgendaDay(events: EventInstance[], today: Date): AgendaDay[] {
  const days = new Map<string, AgendaDay>();
  for (const event of events) {
    const day = agendaDay(event, today);
    const key = dayKey(day);
    const group = days.get(key);
    if (group) group.events.push(event);
    else days.set(key, { key, day, events: [event] });
  }
  return [...days.values()].sort((a, b) => a.day.getTime() - b.day.getTime());
}

/** The days that get a tile: today and the nine after it. */
export const tileDays = (today: Date) =>
  Array.from({ length: AGENDA_TILES }, (_, i) => addDays(today, i));
