"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import EventMosaic from "@/app/components/home/EventMosaic";
import { useHomeFilter } from "@/app/components/home/HomeFilter";
import FilterChip, { ChipRow } from "@/app/components/ui/FilterChip";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import SectionTitle from "@/app/components/ui/SectionTitle";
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
  failed = false,
}: {
  events: EventInstance[];
  /** The server's clock in ms, so the first client render filters the same way. */
  now: number;
  /** The events could not be loaded, which is not the same as there being none. */
  failed?: boolean;
}) {
  const router = useRouter();
  const { filter, setFilter } = useHomeFilter();
  const interests = useInterests();

  const matching = useMemo(
    () => filterEvents(events, filter, new Date(now), interests),
    [events, filter, now, interests],
  );
  // A quiet week, such as over a break, shows what is next rather than nothing.
  const quietWeek = filter === "week" && matching.length === 0 && events.length > 0;
  const shown = quietWeek ? events : matching;

  return (
    <section
      aria-labelledby="feed-title"
      className="flex flex-col gap-4 px-4 pt-7 lg:gap-7 lg:px-0 lg:pt-20"
    >
      <SectionTitle id="feed-title" moreHref="/events" moreLabel="See all events">
        {quietWeek ? "What's your vibe?" : filterTitle(filter)}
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
        {!failed && `${shown.length} ${shown.length === 1 ? "event" : "events"}`}
      </div>
      {failed ? (
        <EmptyState
          headingLevel="h3"
          title="Events did not load"
          body="Something went wrong on our side. Try again in a minute."
          action={<Button onClick={() => router.refresh()}>Try again</Button>}
        />
      ) : shown.length > 0 ? (
        <EventMosaic events={shown} />
      ) : (
        <EmptyState
          headingLevel="h3"
          title={events.length === 0 ? "No events yet" : filterEmpty(filter)}
          body="New events are added every day. Clubs are a good place to look meanwhile."
          action={
            filter === "week" ? (
              <Button href="/clubs">Find clubs to follow</Button>
            ) : (
              <Button onClick={() => setFilter("week")}>Show this week</Button>
            )
          }
        />
      )}
    </section>
  );
}
