import { useState } from "react";
import { useSignedInAction } from "@/app/hooks/useSignedInAction";
import { useMyEvents } from "@/app/lib/my-events-context";
import type { EventInstance } from "@/app/types";

const TITLES = {
  saved: (title: string) => `Sign up to save ${title}`,
  going: (title: string) => `Sign up to save your spot at ${title}`,
};

/**
 * One event's heart (`saved`) or spot (`going`): whether it is on, and a toggle
 * that asks for an account first when there is none.
 */
export function useEventFlag(
  event: Pick<EventInstance, "eventId" | "title">,
  flag: "saved" | "going",
) {
  const { flagsOf, setFlag, refresh } = useMyEvents();
  const runSignedIn = useSignedInAction();
  const [error, setError] = useState<string | null>(null);
  const on = flagsOf(event.eventId)[flag];

  function toggle() {
    runSignedIn(TITLES[flag](event.title), async (justSignedIn) => {
      setError(null);
      try {
        // Someone who just signed in asked for it on, whatever this render says.
        await setFlag(event.eventId, flag, justSignedIn || !on);
      } catch {
        setError("That did not go through. Check your connection and try again.");
        return;
      }
      // The list may have loaded while this was on its way, without it.
      if (justSignedIn) refresh();
    });
  }

  return { on, toggle, error, clearError: () => setError(null) };
}
