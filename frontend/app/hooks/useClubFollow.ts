import { useState } from "react";
import { useSignedInAction } from "@/app/hooks/useSignedInAction";
import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import { hueFor, initialsOf, type Hue } from "@/app/lib/hues";

/** Whether a club is followed, and a toggle that asks for an account first. */
export function useClubFollow(clubId: string, name: string, hue: Hue = hueFor(name)) {
  const { ready, isFollowing, follow, unfollow, refresh } = useFollowedClubs();
  const runSignedIn = useSignedInAction();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const following = isFollowing(clubId);

  function toggle() {
    runSignedIn(
      `Sign up to follow ${name}`,
      async (justSignedIn) => {
        setPending(true);
        setError(null);
        try {
          await (following && !justSignedIn ? unfollow(clubId) : follow(clubId));
        } catch {
          setError("That did not go through. Check your connection and try again.");
          return;
        } finally {
          setPending(false);
        }
        // The list may have loaded while this was on its way, without it.
        if (justSignedIn) refresh();
      },
      { label: initialsOf(name), hue },
    );
  }

  return { following, toggle, busy: pending || !ready, error, clearError: () => setError(null) };
}
