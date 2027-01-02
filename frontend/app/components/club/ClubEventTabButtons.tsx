"use client";

import { chipClasses } from "@/app/components/ui/FilterChip";

export type EventTab = "clubs" | "upcoming" | "going" | "saved" | "past" | "drafts";

const LABELS: Record<EventTab, string> = {
  clubs: "Clubs",
  upcoming: "Upcoming",
  going: "Going",
  saved: "Saved",
  past: "Past",
  drafts: "Drafts",
};

// Fixed order, so two pages showing the same pills never disagree about which
// comes first. Which of them actually appear is decided per call site below —
// a club's dashboard takes Upcoming, Past and Drafts, My events the other three, and
// the list of clubs you run takes Clubs and Drafts.
const ORDER: EventTab[] = ["clubs", "upcoming", "going", "saved", "past", "drafts"];

/**
 * The Upcoming / Going / Saved / Past pills that sit above a list of events.
 *
 * <strong>Counts come in as numbers, not as the event arrays.</strong> This
 * component never renders an event, so taking `EventInstance[]` would have it
 * ask for data it throws away — and, more to the point, an array cannot say
 * "still loading": `[]` and a fetch in flight look identical, and the pill has
 * to show `…` for one and no number for the other. A count of `null` says loading.
 *
 * Each count is three-valued, which is also how a page picks its tabs:
 *   - a number — show this pill, with that many
 *   - `null`   — show this pill, count not known yet
 *   - undefined (omitted) — this page has no such tab, so draw no pill
 *
 * <strong>Controlled.</strong> The selected tab lives in the page, not here.
 * The page renders the event cards under these pills and so has to know which
 * tab is open; state in here would be invisible to it.
 */
export default function ClubEventTabButton({
  value,
  onChange,
  label = "Event timeframe",
  clubsCount,
  upcomingCount,
  goingCount,
  savedCount,
  pastCount,
  draftsCount,
}: {
  value: EventTab;
  onChange: (tab: EventTab) => void;
  /** Names the group for a screen reader. Not drawn. */
  label?: string;
  clubsCount?: number | null;
  upcomingCount?: number | null;
  goingCount?: number | null;
  savedCount?: number | null;
  pastCount?: number | null;
  draftsCount?: number | null;
}) {
  const counts: Record<EventTab, number | null | undefined> = {
    clubs: clubsCount,
    upcoming: upcomingCount,
    going: goingCount,
    saved: savedCount,
    past: pastCount,
    drafts: draftsCount,
  };

  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {ORDER.filter((tab) => counts[tab] !== undefined).map((tab) => (
        <button
          key={tab}
          role="tab"
          aria-selected={value === tab}
          onClick={() => onChange(tab)}
          className={`${chipClasses(value === tab)} max-[359px]:px-3.5`}
        >
          {LABELS[tab]}
          {/* Only null reaches the fallback — undefined counts were filtered
              out above, so a missing tab is absent rather than showing "…".
              An empty tab says so when it is opened, not with a 0. */}
          {counts[tab] !== 0 && <span className="ml-1.5">{counts[tab] ?? "…"}</span>}
        </button>
      ))}
    </div>
  );
}
