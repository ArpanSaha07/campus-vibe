import { formatEventDay, fromEventInputValue } from "@/app/lib/event-zone";
import type { EventDate, EventInstance, Repeat } from "@/app/types";

// Events that repeat. The backend makes the dates (`Repeat.java`); the same
// rules are here so the form can say how many there will be before it saves.

const DAY_MS = 86_400_000;
const NTH = ["first", "second", "third", "fourth", "last"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const REPEAT_LABELS: Record<Repeat, string> = {
  WEEKLY: "Every week",
  BIWEEKLY: "Every two weeks",
  MONTHLY: "Every month",
  CUSTOM: "Custom",
};

/** The same for a reader, who did not pick it from a menu. */
export const repeatText = (repeat: Repeat) =>
  repeat === "CUSTOM" ? "Several dates" : REPEAT_LABELS[repeat];

/** As `EventService.MAX_DATES` has it, the first one counted. */
export const MAX_DATES = 60;

/** `Tue Feb 9` */
export const dayLabel = (day: string) => formatEventDay(fromEventInputValue(`${day}T12:00`)!);

/** Dates at the event's own time. */
export const atUsualTime = (days: string[]): EventDate[] =>
  days.map((day) => ({ day, startTime: null, endTime: null }));

// Days are counted in UTC, where each has 24 hours.
const utcDay = (key: string) => new Date(`${key}T00:00Z`);
const keyOf = (day: Date) => day.toISOString().slice(0, 10);
const nthOf = (day: Date) => Math.floor((day.getUTCDate() - 1) / 7);

/** `Every month, on the second Tuesday` once the first day is known. */
export function repeatLabel(repeat: Repeat, firstDay: string): string {
  if (repeat !== "MONTHLY" || !firstDay) return REPEAT_LABELS[repeat];
  const day = utcDay(firstDay);
  return `Every month, on the ${NTH[nthOf(day)]} ${WEEKDAYS[day.getUTCDay()]}`;
}

/** The same weekday of a later month. The fifth means the last: not every month has five. */
function sameWeekday(first: Date, monthsLater: number): Date {
  const year = first.getUTCFullYear();
  const month = first.getUTCMonth() + monthsLater;
  if (nthOf(first) === 4) {
    const last = new Date(Date.UTC(year, month + 1, 0));
    return new Date(last.getTime() - ((last.getUTCDay() - first.getUTCDay() + 7) % 7) * DAY_MS);
  }
  const start = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() - start.getUTCDay() + 7) % 7;
  return new Date(start.getTime() + (offset + nthOf(first) * 7) * DAY_MS);
}

/** Every day it happens, `2027-01-15` each, up to and including the last one. Custom days follow no rule. */
export function repeatDays(repeat: Repeat, firstDay: string, untilDay: string): string[] {
  if (!firstDay || !untilDay || repeat === "CUSTOM") return [];
  const first = utcDay(firstDay);
  const until = utcDay(untilDay);
  const days: string[] = [];
  let day = first;
  // A year of weeks is the most an event may repeat.
  for (let i = 1; day <= until && i <= 60; i++) {
    days.push(keyOf(day));
    day =
      repeat === "MONTHLY"
        ? sameWeekday(first, i)
        : new Date(first.getTime() + i * (repeat === "WEEKLY" ? 7 : 14) * DAY_MS);
  }
  return days;
}

/** The latest last date: a year after the first. */
export function latestRepeatDay(firstDay: string): string {
  const day = utcDay(firstDay);
  day.setUTCFullYear(day.getUTCFullYear() + 1);
  return keyOf(day);
}

/** `5 dates. The last is Tue Feb 9.` */
export function repeatSummary(days: string[]): string {
  const last = days.at(-1);
  return last ? `${days.length} dates. The last is ${dayLabel(last)}.` : "";
}

/**
 * Only the first date of each repeating event, so that one weekly event does not
 * fill a list. For events that come soonest first.
 */
export function nextOfEach<T extends Pick<EventInstance, "seriesId">>(events: T[]): T[] {
  const seen = new Set<string>();
  return events.filter(({ seriesId }) => {
    if (!seriesId) return true;
    if (seen.has(seriesId)) return false;
    seen.add(seriesId);
    return true;
  });
}
