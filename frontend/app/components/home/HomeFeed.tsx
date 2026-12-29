"use client";

import { useEffect, useMemo, useState } from "react";
import EventMosaic from "@/app/components/home/EventMosaic";
import IntentTiles from "@/app/components/home/IntentTiles";
import FilterChip, { ChipRow } from "@/app/components/night/FilterChip";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import SectionTitle from "@/app/components/night/SectionTitle";
import { useAuth } from "@/app/lib/auth-context";
import { filterEmpty, filterEvents, filterTitle, type FilterKey } from "@/app/lib/event-filters";
import { getProfile } from "@/app/lib/profile";
import type { EventInstance } from "@/app/types";

/** The phone's row is shorter: its four floor tiles cover the rest. */
const CHIPS: { key: FilterKey; label: string; show?: "phone" | "desktop" }[] = [
  { key: "week", label: "This week" },
  { key: "tonight", label: "Tonight" },
  { key: "tomorrow", label: "Tomorrow", show: "desktop" },
  { key: "weekend", label: "Weekend" },
  { key: "free", label: "Free", show: "phone" },
  { key: "music", label: "Music", show: "phone" },
  { key: "free-food", label: "Free food", show: "desktop" },
  { key: "workshops", label: "Workshops", show: "desktop" },
  { key: "outdoors", label: "Outdoors", show: "desktop" },
];

const SHOW = { phone: "contents lg:hidden", desktop: "hidden lg:contents" };

/** The signed-in student's interests. Empty while unknown, which hides the chip. */
function useInterests(): string[] {
  const { isAuthenticated } = useAuth();
  const [interests, setInterests] = useState<string[]>([]);
  useEffect(() => {
    if (!isAuthenticated) return setInterests([]);
    let cancelled = false;
    getProfile()
      .then((profile) => !cancelled && setInterests(profile.interests))
      .catch((error) => console.error("Interests could not be loaded:", error));
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);
  return interests;
}

/**
 * The home page's events and the filters over them. Every filter works on the
 * list the server already sent, so a tap answers at once.
 */
export default function HomeFeed({
  events,
  now,
}: {
  events: EventInstance[];
  /** The server's clock in ms, so the first client render filters the same way. */
  now: number;
}) {
  const [filter, setFilter] = useState<FilterKey>("week");
  const interests = useInterests();

  const matching = useMemo(
    () => filterEvents(events, filter, new Date(now), interests),
    [events, filter, now, interests],
  );
  // A quiet week, such as over a break, shows what is next rather than nothing.
  const quietWeek = filter === "week" && matching.length === 0 && events.length > 0;
  const shown = quietWeek ? events : matching;

  return (
    <>
      <IntentTiles selected={filter} onSelect={setFilter} />
      <section
        aria-labelledby="feed-title"
        className="flex flex-col gap-4 px-4 pt-10 lg:gap-7 lg:px-0 lg:pt-20"
      >
        <SectionTitle id="feed-title" moreHref="/events" moreLabel="See all events">
          {quietWeek ? "Coming up next" : filterTitle(filter)}
        </SectionTitle>
        <ChipRow label="Filter events">
          {CHIPS.map(({ key, label, show }) => (
            <div key={key} className={show ? SHOW[show] : "contents"}>
              <FilterChip selected={filter === key} onClick={() => setFilter(key)}>
                {label}
              </FilterChip>
            </div>
          ))}
          {interests.length > 0 && (
            <FilterChip selected={filter === "for-you"} onClick={() => setFilter("for-you")}>
              For you
            </FilterChip>
          )}
        </ChipRow>
        <div aria-live="polite" className="sr-only">
          {shown.length} {shown.length === 1 ? "event" : "events"}
        </div>
        {shown.length > 0 ? (
          <EventMosaic events={shown} />
        ) : (
          <NightMessage
            headingLevel="h3"
            title={events.length === 0 ? "No events yet" : filterEmpty(filter)}
            body="New events are added every day. Clubs are a good place to look meanwhile."
            action={
              filter === "week" ? (
                <NightButton href="/clubs">Find clubs to follow</NightButton>
              ) : (
                <NightButton onClick={() => setFilter("week")}>Show this week</NightButton>
              )
            }
          />
        )}
      </section>
    </>
  );
}
