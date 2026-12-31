import { useEffect, useState } from "react";
import { listEventCounts } from "@/app/lib/event";
import type { EventCounts } from "@/app/types";

/**
 * How many are going to and saved each of a club's events, by event id. Empty
 * until it loads and when it fails: the lists show their events without it.
 */
export function useEventCounts(clubId: string): Record<string, EventCounts> {
  const [counts, setCounts] = useState<Record<string, EventCounts>>({});
  useEffect(() => {
    let cancelled = false;
    listEventCounts(clubId)
      .then((list) => {
        if (!cancelled) setCounts(Object.fromEntries(list.map((entry) => [entry.eventId, entry])));
      })
      .catch((error) => console.error("Event counts could not be loaded:", error));
    return () => {
      cancelled = true;
    };
  }, [clubId]);
  return counts;
}
