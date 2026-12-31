"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/app/lib/auth-context";
import { listClubCreationRequests } from "@/app/lib/club-creation-requests";
import { listEventCounts, listUpcomingEvents } from "@/app/lib/event";
import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { useMyEvents } from "@/app/lib/my-events-context";
import { buildNotifications, type AppNotification } from "@/app/lib/notifications";
import { isAdmin } from "@/app/lib/user";
import type { ClubCreationRequest, EventCounts, EventInstance } from "@/app/types";

// Read state is a timestamp in this browser: everything older is read. It is
// not a credential and says nothing about anyone, so localStorage is fine.

const REFRESH_MS = 60_000;
/** Counts change slowly, and there is one request per club. */
const COUNTS_REFRESH_MS = 10 * 60_000;
const readKey = (userId: number) => `cv_notifications_read:${userId}`;

interface NotificationsContextType {
  notifications: AppNotification[];
  isUnread: (notification: AppNotification) => boolean;
  unreadCount: number;
  markAllRead: () => void;
  now: Date;
}

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { events: myEvents } = useMyEvents();
  const { clubs } = useFollowedClubs();
  const { clubs: managedClubs, invitations, ownershipTransfers } = useManagedClubs();
  const [upcoming, setUpcoming] = useState<EventInstance[]>([]);
  const [clubRequests, setClubRequests] = useState<ClubCreationRequest[]>([]);
  const [teamEvents, setTeamEvents] = useState<{ clubId: string; counts: EventCounts }[]>([]);
  const [readAt, setReadAt] = useState(0);
  const [now, setNow] = useState(() => new Date());

  const userId = user?.id ?? null;
  const admin = isAdmin(user);
  const followsAnyone = clubs.length > 0;

  useEffect(() => {
    if (userId === null) return;
    setReadAt(Number(localStorage.getItem(readKey(userId))) || 0);
    const timer = setInterval(() => setNow(new Date()), REFRESH_MS);
    return () => clearInterval(timer);
  }, [userId]);

  useEffect(() => {
    if (userId === null || !followsAnyone) return setUpcoming([]);
    let cancelled = false;
    listUpcomingEvents()
      .then((events) => !cancelled && setUpcoming(events))
      .catch((error) => console.error("New events could not be loaded:", error));
    return () => {
      cancelled = true;
    };
  }, [userId, followsAnyone]);

  // Asked again every minute, so a reviewed club leaves the list and a new one
  // shows without a reload.
  useEffect(() => {
    if (userId === null || !admin) return setClubRequests([]);
    let cancelled = false;
    listClubCreationRequests("PENDING")
      .then((requests) => !cancelled && setClubRequests(requests))
      .catch((error) => console.error("Clubs waiting for review could not be loaded:", error));
    return () => {
      cancelled = true;
    };
  }, [userId, admin, now]);

  const managedIds = managedClubs.map(({ clubId }) => clubId).join(",");
  const countsRound = Math.floor(now.getTime() / COUNTS_REFRESH_MS);
  useEffect(() => {
    if (userId === null || !managedIds) return setTeamEvents([]);
    let cancelled = false;
    Promise.all(
      managedIds.split(",").map((clubId) =>
        listEventCounts(clubId)
          .then((list) => list.map((counts) => ({ clubId, counts })))
          // One club that fails must not hide the others.
          .catch((error) => {
            console.error("Event counts could not be loaded:", error);
            return [];
          }),
      ),
    ).then((lists) => !cancelled && setTeamEvents(lists.flat()));
    return () => {
      cancelled = true;
    };
  }, [userId, managedIds, countsRound]);

  const notifications = useMemo(
    () =>
      userId === null
        ? []
        : buildNotifications({
            now,
            myEvents,
            upcoming,
            followedClubIds: new Set(clubs.map((c) => c.clubId)),
            invitations,
            transfers: ownershipTransfers,
            clubRequests,
            teamEvents,
          }),
    [userId, now, myEvents, upcoming, clubs, invitations, ownershipTransfers, clubRequests, teamEvents],
  );

  const isUnread = useCallback((n: AppNotification) => n.at.getTime() > readAt, [readAt]);

  const markAllRead = useCallback(() => {
    if (userId === null) return;
    const at = Date.now();
    localStorage.setItem(readKey(userId), String(at));
    setReadAt(at);
  }, [userId]);

  const value = useMemo(
    () => ({
      notifications,
      isUnread,
      unreadCount: notifications.filter(isUnread).length,
      markAllRead,
      now,
    }),
    [notifications, isUnread, markAllRead, now],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (context === undefined) {
    throw new Error("useNotifications must be used within NotificationsProvider");
  }
  return context;
}
