import { useState } from "react";
import { useSignedInAction } from "@/app/hooks/useSignedInAction";
import { ApiError } from "@/app/lib/api";
import { parseApiError } from "@/app/lib/auth-errors";
import { useMyEvents } from "@/app/lib/my-events-context";
import type { EventInstance } from "@/app/types";

const FAILED = "That did not go through. Check your connection and try again.";

const TITLES = {
  saved: (title: string) => `Sign up to save ${title}`,
  going: (title: string) => `Sign up to save your spot at ${title}`,
  reminder: (title: string) => `Sign up to be reminded about ${title}`,
};

/**
 * One event's heart (`saved`), spot (`going`) or registration `reminder`: whether it is on, and a toggle
 * that asks for an account first when there is none.
 */
export function useEventFlag(
  event: Pick<EventInstance, "eventId" | "title">,
  flag: keyof typeof TITLES,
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
      } catch (err) {
        // A refusal says why, such as an event that filled up a moment ago.
        const refused = err instanceof ApiError && err.status === 400;
        setError(refused ? parseApiError(err, FAILED) : FAILED);
        return;
      }
      // The list may have loaded while this was on its way, without it.
      if (justSignedIn) refresh();
    });
  }

  return { on, toggle, error, clearError: () => setError(null) };
}
