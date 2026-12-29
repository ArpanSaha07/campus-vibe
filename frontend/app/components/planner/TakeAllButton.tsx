"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import Toast from "@/app/components/ui/Toast";
import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import { useMyEvents } from "@/app/lib/my-events-context";
import type { PlannerPick } from "@/app/types";

/**
 * Takes a whole answer at once: saves every event, or follows every club. Once
 * all of them are taken it says so. Nothing for a single pick, which has its
 * own button.
 */
export default function TakeAllButton({ picks }: { picks: PlannerPick[] }) {
  const { flagsOf, setFlag } = useMyEvents();
  const { isFollowing, follow, refresh } = useFollowedClubs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (picks.length < 2) return null;

  const events = picks[0].kind === "event";
  const taken = (pick: PlannerPick) =>
    pick.kind === "event" ? flagsOf(pick.event.eventId).saved : isFollowing(pick.club.clubId);
  const left = picks.filter((pick) => !taken(pick));
  const done = left.length === 0;
  const count = picks.length === 2 ? "both" : `all ${picks.length}`;
  const label = events
    ? done
      ? "Saved to my events"
      : `Save ${count} to my events`
    : done
      ? "Following these clubs"
      : `Follow ${count} clubs`;

  async function takeAll() {
    setBusy(true);
    setError(null);
    const results = await Promise.allSettled(
      left.map((pick) =>
        pick.kind === "event"
          ? setFlag(pick.event.eventId, "saved", true)
          : follow(pick.club.clubId),
      ),
    );
    if (results.some((result) => result.status === "rejected")) {
      setError("Some of them did not go through. Try again.");
      // One refused follow puts the whole list back, the accepted ones too.
      if (!events) refresh();
    }
    setBusy(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={takeAll}
        disabled={busy || done}
        className={nightButtonClasses(done ? "ghost" : "pink", "md", "rounded-xl max-lg:h-[52px]")}
      >
        {done && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}
        {label}
      </button>
      <Toast message={error} onDismiss={() => setError(null)} />
    </>
  );
}
