import { eventCalendarDay } from "@/app/lib/event-zone";
import { addDays, startOfDay } from "@/app/lib/my-events";
import type { EventInstance } from "@/app/types";

// Where each event goes in a month grid: which week, which days and which line.
// Kept out of the component so the placing stays testable.

/** An event that ends by six in the morning belongs to the night before. */
const NIGHT_MS = 6 * 60 * 60 * 1000;

/** The first and last calendar day an event is shown on. */
export function eventDays(event: Pick<EventInstance, "dateTime" | "endTime">): {
  first: Date;
  last: Date;
} {
  const first = eventCalendarDay(event.dateTime);
  const last = eventCalendarDay(new Date(event.endTime.getTime() - NIGHT_MS));
  return { first, last: last < first ? first : last };
}

/** The events on a day, in the order they start. */
export function eventsOnDay(events: EventInstance[], day: Date): EventInstance[] {
  const at = startOfDay(day).getTime();
  return events
    .filter((event) => {
      const { first, last } = eventDays(event);
      return first.getTime() <= at && last.getTime() >= at;
    })
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
}

/** One event in one week. Columns and lines count from 0. */
export interface WeekTab {
  event: EventInstance;
  from: number;
  to: number;
  line: number;
  /** It began in an earlier week, or goes on into the next. */
  continued: boolean;
  continues: boolean;
  /** On one day only, so its time says when. */
  oneDay: boolean;
}

export interface CalendarWeek {
  days: Date[];
  tabs: WeekTab[];
  /** How many events of each day did not fit. */
  hidden: number[];
}

/** The weeks that `month` touches, Monday first: four, five or six of them. */
export function monthWeeks(month: Date): Date[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  return Array.from({ length: Math.ceil((lead + length) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(first, week * 7 + day - lead)),
  );
}

/**
 * Puts a week's events on lines, the longest first so that one event is one
 * unbroken tab. A day with more than `lines` gives its last line to the count of
 * the rest.
 */
export function layOutWeek(events: EventInstance[], days: Date[], lines: number): CalendarWeek {
  const placed = events
    .map((event) => ({ event, ...eventDays(event) }))
    .filter(({ first, last }) => first <= days[6] && last >= days[0])
    .sort(
      (a, b) =>
        b.last.getTime() - b.first.getTime() - (a.last.getTime() - a.first.getTime()) ||
        a.event.dateTime.getTime() - b.event.dateTime.getTime(),
    );

  const tabs: WeekTab[] = [];
  for (const { event, first, last } of placed) {
    const from = days.findIndex((day) => day >= first);
    const to = days.findLastIndex((day) => day <= last);
    let line = 0;
    while (tabs.some((tab) => tab.line === line && tab.from <= to && tab.to >= from)) line++;
    tabs.push({
      event,
      from,
      to,
      line,
      continued: first < days[0],
      continues: last > days[6],
      oneDay: first.getTime() === last.getTime(),
    });
  }

  const onDay = (tab: WeekTab, day: number) => tab.from <= day && tab.to >= day;
  const full = days.map((_, day) => tabs.some((tab) => onDay(tab, day) && tab.line >= lines));
  const fits = (tab: WeekTab) =>
    tab.line < lines - 1 || !full.slice(tab.from, tab.to + 1).includes(true);

  return {
    days,
    tabs: tabs.filter(fits),
    hidden: days.map((_, day) => tabs.filter((tab) => onDay(tab, day) && !fits(tab)).length),
  };
}
