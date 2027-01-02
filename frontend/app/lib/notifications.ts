import { eventPath } from "@/app/lib/event-path";
import { hasEnded, isOngoing } from "@/app/lib/event-time";
import {
  eventDaysBetween,
  formatEventClock,
  formatEventDay,
  fromEventInputValue,
  toEventInputValue,
} from "@/app/lib/event-zone";
import { placeOf, signUpOf, turnout } from "@/app/lib/event-text";
import { registrationOf, registrationWhen } from "@/app/lib/registration";
import { nextOfEach } from "@/app/lib/event-repeat";
import type {
  ClubCreationRequest,
  ClubInvitation,
  EventCounts,
  EventInstance,
  MyEvent,
  OwnershipTransfer,
} from "@/app/types";

// The backend has no notifications yet (docs/product.md, Planned). These are
// worked out in the browser from what it already returns, so the bell shows
// true things today. When an endpoint exists, only this file and
// notifications-context.tsx change; the components take AppNotification as is.

export type NotificationKind = 
  | "reminder"
  | "event-moved"
  | "registration"
  | "team-reminder"
  | "new-event"
  | "invitation"
  | "club-request";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  href: string;
  at: Date;
  /** The sentence, with the part to print bold. */
  before?: string;
  subject: string;
  after: string;
  /** A photo, or the name whose initials light a tile. */
  image?: string;
  tileName: string;
}

const DAY_MS = 86_400_000;
const NEW_EVENT_DAYS = 14;
/** The second time a club's team hears about an event. The emails use the same two. */
const TEAM_SOON_MS = 2 * 3_600_000;
/** Changes the club made this close together are one piece of news. */
const SAME_SITTING_MS = 3_600_000;
const MAX_NOTIFICATIONS = 20;

/** A day before, but never older than this morning, or tonight's event would sit under Earlier. */
function dayBefore(at: Date, now: Date): Date {
  const midnight = fromEventInputValue(`${toEventInputValue(now).slice(0, 10)}T00:00`);
  return new Date(Math.max(at.getTime() - DAY_MS, midnight?.getTime() ?? 0));
}

function reminder({ event }: MyEvent, now: Date): AppNotification | null {
  const untilStart = event.dateTime.getTime() - now.getTime();
  if (hasEnded(event, now) || untilStart > DAY_MS) return null;
  const day = eventDaysBetween(now, event.dateTime) === 0 ? "today" : "tomorrow";
  return {
    id: `reminder-${event.eventId}`,
    kind: "reminder",
    href: eventPath(event),
    at: dayBefore(event.dateTime, now),
    subject: event.title,
    after: isOngoing(event, now)
      ? "is happening now"
      : `starts ${day} at ${formatEventClock(event.dateTime)}`,
    image: event.images[0],
    tileName: event.title,
  };
}

/** A saved event, or one you are going to, that got a new time or place. */
function moved({ event, timeChangedAt, placeChangedAt }: MyEvent, now: Date): AppNotification | null {
  const time = timeChangedAt?.getTime() ?? 0;
  const place = placeChangedAt?.getTime() ?? 0;
  const at = Math.max(time, place);
  if (at === 0 || hasEnded(event, now)) return null;
  const isNew = (change: number) => at - change < SAME_SITTING_MS;
  const when = `${formatEventDay(event.dateTime)}, ${formatEventClock(event.dateTime)}`;
  const { place: venue, room } = placeOf(event);
  const where = [venue, room].filter(Boolean).join(", ");
  return {
    id: `moved-${event.eventId}`,
    kind: "event-moved",
    href: eventPath(event),
    at: new Date(at),
    subject: event.title,
    after:
      isNew(time) && isNew(place)
        ? `has a new time and place: ${when}, ${where}`
        : isNew(time)
          ? `has a new time: ${when}`
          : `has a new place: ${where}`,
    image: event.images[0],
    tileName: event.title,
  };
}

/**
 * Registration for an event you saved and are not going to yet: its opening
 * moved, it opens or opened within a day, or it closes within one.
 */
function registration(mine: MyEvent, now: Date): AppNotification | null {
  const { event, going, registrationOpensChangedAt: changed } = mine;
  if (going || hasEnded(event, now)) return null;
  const { registrationOpensAt: opens, registrationClosesAt: closes } = event;
  const tickets = signUpOf(event) === "ticket";
  const news = (id: string, at: Date, after: string): AppNotification => ({
    id: `registration-${id}-${event.eventId}`,
    kind: "registration",
    href: eventPath(event),
    at,
    before: tickets ? "Tickets for" : "Registration for",
    subject: event.title,
    after,
    image: event.images[0],
    tileName: event.title,
  });
  const isNear = (at: Date) => at.getTime() - now.getTime() <= DAY_MS;
  const when = (at: Date) =>
    `${eventDaysBetween(now, at) === 0 ? "today" : "tomorrow"} at ${formatEventClock(at)}`;

  const status = registrationOf(event, now);
  if (status === "closed") return null;
  if (status === "upcoming") {
    if (isNear(opens!)) {
      return news("opens", dayBefore(opens!, now), `${tickets ? "go on sale" : "opens"} ${when(opens!)}`);
    }
    return changed
      ? news("moved", changed, `now ${tickets ? "go on sale" : "opens"} ${registrationWhen(opens!)}`)
      : null;
  }
  // A short one is still news that it opened, rather than that it closes.
  if (opens && now.getTime() - opens.getTime() < DAY_MS) {
    return news("open", opens, tickets ? "are on sale" : "is open");
  }
  return closes && isNear(closes)
    ? news("closes", dayBefore(closes, now), `${tickets ? "stop selling" : "closes"} ${when(closes)}`)
    : null;
}

/** Dates of a repeating event that open together are one piece of news. */
function onceForEachSeries(myEvents: MyEvent[], now: Date): AppNotification[] {
  const seen = new Set<string>();
  return [...myEvents]
    .sort((a, b) => a.event.dateTime.getTime() - b.event.dateTime.getTime())
    .flatMap((mine) => {
      const item = registration(mine, now);
      if (!item) return [];
      const key = [mine.event.seriesId ?? mine.event.eventId, item.after].join();
      if (seen.has(key)) return [];
      seen.add(key);
      return [item];
    });
}

/** A change to several dates of a repeating event is one piece of news, about the first of them. */
function movedOnce(myEvents: MyEvent[], now: Date): MyEvent[] {
  const seen = new Set<string>();
  return myEvents
    .filter(({ event }) => !hasEnded(event, now))
    .sort((a, b) => a.event.dateTime.getTime() - b.event.dateTime.getTime())
    .filter(({ event, timeChangedAt, placeChangedAt }) => {
      if (!event.seriesId) return true;
      const news = [event.seriesId, timeChangedAt?.getTime(), placeChangedAt?.getTime()].join();
      return !seen.has(news) && seen.add(news);
    });
}

/** For the people who run a club: its event is close, and this many are coming. */
function teamReminder(clubId: string, counts: EventCounts, now: Date): AppNotification | null {
  const start = counts.dateTime.getTime();
  const untilStart = start - now.getTime();
  if (untilStart > DAY_MS || untilStart <= 0) return null;
  const day = eventDaysBetween(now, counts.dateTime) === 0 ? "today" : "tomorrow";
  return {
    id: `team-${counts.eventId}`,
    kind: "team-reminder",
    href: `/manage/${clubId}/events/${counts.eventId}`,
    // Two hours before, it becomes news again.
    at: new Date(start - (untilStart <= TEAM_SOON_MS ? TEAM_SOON_MS : DAY_MS)),
    before: "Your event",
    subject: counts.title,
    after: `starts ${day} at ${formatEventClock(counts.dateTime)}. ${turnout(counts)}`,
    tileName: counts.title,
  };
}

function newEvent(event: EventInstance): AppNotification {
  return {
    // One for the whole of a repeating event, whichever date is next.
    id: `new-${event.seriesId ?? event.eventId}`,
    kind: "new-event",
    href: eventPath(event),
    at: event.createdAt,
    subject: event.organizerName,
    after: `added a new event, ${event.title}`,
    image: event.images[0],
    tileName: event.organizerName,
  };
}

export function buildNotifications({
  now,
  myEvents,
  upcoming,
  followedClubIds,
  invitations,
  transfers,
  clubRequests,
  teamEvents = [],
}: {
  now: Date;
  myEvents: MyEvent[];
  upcoming: EventInstance[];
  followedClubIds: Set<string>;
  invitations: ClubInvitation[];
  transfers: OwnershipTransfer[];
  /** Clubs waiting for review. Only a platform admin has any. */
  clubRequests: ClubCreationRequest[];
  /** The events of the clubs this person helps run, with how many are coming. */
  teamEvents?: { clubId: string; counts: EventCounts }[];
}): AppNotification[] {
  const all: AppNotification[] = [
    ...myEvents.map((e) => reminder(e, now)).filter((n) => n !== null),
    ...movedOnce(myEvents, now).map((e) => moved(e, now)).filter((n) => n !== null),
    ...onceForEachSeries(myEvents, now),
    ...teamEvents
      .map(({ clubId, counts }) => teamReminder(clubId, counts, now))
      .filter((n) => n !== null),
    ...nextOfEach(upcoming)
      .filter(
        (e) =>
          followedClubIds.has(e.organizer) &&
          now.getTime() - e.createdAt.getTime() < NEW_EVENT_DAYS * DAY_MS,
      )
      .map(newEvent),
    ...invitations.map((i) => ({
      id: `invitation-${i.invitationId}`,
      kind: "invitation" as const,
      href: "/invitations",
      at: new Date(i.invitedAt),
      before: "You are invited to help run",
      subject: i.clubName,
      after: "",
      tileName: i.clubName,
    })),
    ...transfers.map((t) => ({
      id: `transfer-${t.transferId}`,
      kind: "invitation" as const,
      href: "/invitations",
      at: new Date(t.createdAt),
      before: `${t.fromUserName} wants to hand you`,
      subject: t.clubName,
      after: "",
      tileName: t.clubName,
    })),
    ...clubRequests.map((r) => ({
      id: `club-request-${r.id}`,
      kind: "club-request" as const,
      href: "/admin",
      at: new Date(r.requestedAt),
      before: `${r.userName} wants to start`,
      subject: r.name,
      after: "and is waiting for your review",
      tileName: r.name,
    })),
  ];
  return all.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, MAX_NOTIFICATIONS);
}

/** `just now`, `10 minutes ago`, `3 hours ago`, `Yesterday`, `5 days ago`. */
export function timeAgo(at: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - at.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"} ago`;
  if (minutes < 60) return count(minutes, "minute");
  const days = eventDaysBetween(at, now);
  if (days === 0) return count(Math.floor(minutes / 60), "hour");
  return days === 1 ? "Yesterday" : count(days, "day");
}
