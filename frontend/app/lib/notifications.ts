import { eventPath } from "@/app/lib/event-path";
import { hasEnded, isOngoing } from "@/app/lib/event-time";
import {
  eventDaysBetween,
  formatEventClock,
  fromEventInputValue,
  toEventInputValue,
} from "@/app/lib/event-zone";
import type {
  ClubCreationRequest,
  ClubInvitation,
  EventInstance,
  MyEvent,
  OwnershipTransfer,
} from "@/app/types";

// The backend has no notifications yet (docs/product.md, Planned). These are
// worked out in the browser from what it already returns, so the bell shows
// true things today. When an endpoint exists, only this file and
// notifications-context.tsx change; the components take AppNotification as is.

export type NotificationKind = "reminder" | "new-event" | "invitation" | "club-request";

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
const MAX_NOTIFICATIONS = 20;

function reminder({ event }: MyEvent, now: Date): AppNotification | null {
  const untilStart = event.dateTime.getTime() - now.getTime();
  if (hasEnded(event, now) || untilStart > DAY_MS) return null;
  const day = eventDaysBetween(now, event.dateTime) === 0 ? "today" : "tomorrow";
  const dayBefore = event.dateTime.getTime() - DAY_MS;
  // Never older than this morning, or tonight's event would sit under Earlier.
  const midnight = fromEventInputValue(`${toEventInputValue(now).slice(0, 10)}T00:00`);
  return {
    id: `reminder-${event.eventId}`,
    kind: "reminder",
    href: eventPath(event),
    at: new Date(Math.max(dayBefore, midnight?.getTime() ?? 0)),
    subject: event.title,
    after: isOngoing(event, now)
      ? "is happening now"
      : `starts ${day} at ${formatEventClock(event.dateTime)}`,
    image: event.images[0],
    tileName: event.title,
  };
}

function newEvent(event: EventInstance): AppNotification {
  return {
    id: `new-${event.eventId}`,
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
}: {
  now: Date;
  myEvents: MyEvent[];
  upcoming: EventInstance[];
  followedClubIds: Set<string>;
  invitations: ClubInvitation[];
  transfers: OwnershipTransfer[];
  /** Clubs waiting for review. Only a platform admin has any. */
  clubRequests: ClubCreationRequest[];
}): AppNotification[] {
  const all: AppNotification[] = [
    ...myEvents.map((e) => reminder(e, now)).filter((n) => n !== null),
    ...upcoming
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
