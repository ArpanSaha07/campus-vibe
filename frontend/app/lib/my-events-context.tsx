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
import {
  cancelRegistrationReminder,
  cancelRsvp,
  getMyEvents,
  remindOfRegistration,
  rsvpToEvent,
  saveEvent,
  unsaveEvent,
} from "@/app/lib/event";
import type { MyEvent } from "@/app/types";

// Which events the signed-in user saved or is going to, held once for the app.
//
// Same reasoning as FollowedClubsProvider: a heart cannot know whether it is
// lit, only the server does, and asking per card would be one request each.
// Until this existed every heart started empty, saved event or not.

type Flag = "saved" | "going" | "reminder";
type Flags = Record<Flag, boolean>;

const NONE: Flags = { saved: false, going: false, reminder: false };

const REQUESTS: Record<Flag, { on: (id: string) => Promise<void>; off: (id: string) => Promise<void> }> = {
  saved: { on: saveEvent, off: unsaveEvent },
  going: { on: rsvpToEvent, off: cancelRsvp },
  reminder: { on: remindOfRegistration, off: cancelRegistrationReminder },
};

/** What the server changes along with a flag: a reminder is for a saved event. */
function changes(flag: Flag, on: boolean): Partial<Flags> {
  if (flag === "reminder" && on) return { reminder: true, saved: true };
  if (flag === "saved" && !on) return { saved: false, reminder: false };
  return { [flag]: on };
}

interface MyEventsContextType {
  /** False while the list is on its way, so a heart does not flash the wrong state. */
  ready: boolean;
  /** As last loaded. Carries the event itself, for the notifications. */
  events: MyEvent[];
  flagsOf: (eventId: string) => Flags;
  /** Optimistic. Rejects, after putting the old value back, if the server refuses. */
  setFlag: (eventId: string, flag: Flag, on: boolean) => Promise<void>;
  /** Re-reads the list after a change made elsewhere, such as by the planner. */
  refresh: () => void;
}

const MyEventsContext = createContext<MyEventsContextType | undefined>(undefined);

export function MyEventsProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const [events, setEvents] = useState<MyEvent[]>([]);
  const [flags, setFlags] = useState<Record<string, Flags>>({});
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      setEvents([]);
      setFlags({});
      setReady(true);
      return;
    }
    let cancelled = false;
    getMyEvents()
      .then((list) => {
        if (cancelled) return;
        setEvents(list);
        setFlags(
          Object.fromEntries(
            list.map(({ event, saved, going, reminder = false }) => [event.eventId, { saved, going, reminder }]),
          ),
        );
      })
      // Every heart then reads empty, which is the safe way round: saving twice
      // is harmless, removing something never shown as saved is not.
      .catch((error) => console.error("Saved events could not be loaded:", error))
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, loading, tick]);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  const flagsOf = useCallback((eventId: string) => flags[eventId] ?? NONE, [flags]);

  const setFlag = useCallback(async (eventId: string, flag: Flag, on: boolean) => {
    const changed = changes(flag, on);
    const old: Partial<Flags> = {};
    setFlags((all) => {
      const before = all[eventId] ?? NONE;
      for (const key of Object.keys(changed) as Flag[]) old[key] = before[key];
      return { ...all, [eventId]: { ...before, ...changed } };
    });
    try {
      await REQUESTS[flag][on ? "on" : "off"](eventId);
    } catch (error) {
      setFlags((all) => ({ ...all, [eventId]: { ...(all[eventId] ?? NONE), ...old } }));
      throw error;
    }
  }, []);

  const value = useMemo(
    () => ({ ready, events, flagsOf, setFlag, refresh }),
    [ready, events, flagsOf, setFlag, refresh],
  );

  return <MyEventsContext.Provider value={value}>{children}</MyEventsContext.Provider>;
}

export function useMyEvents() {
  const context = useContext(MyEventsContext);
  if (context === undefined) throw new Error("useMyEvents must be used within MyEventsProvider");
  return context;
}
