import { connection } from "next/server";
import HomeFeed from "@/app/components/home/HomeFeed";
import HomeHero from "@/app/components/home/HomeHero";
import { listUpcomingEvents } from "@/app/lib/event";
import { featuredFirst, heroEvents } from "@/app/lib/event-filters";
import { nextOfEach } from "@/app/lib/event-repeat";
import type { EventInstance } from "@/app/types";

/** More than anyone scrolls, and it keeps the page a sensible size. */
const MAX_EVENTS = 100;

/**
 * Fetches the events once for the hero and the feed. A backend that is down
 * costs this part of the page and nothing else.
 */
export default async function HomeEvents() {
  // Request time, never build time: the build has no backend (BUG-027).
  await connection();

  let events: EventInstance[];
  try {
    events = featuredFirst(nextOfEach(await listUpcomingEvents())).slice(0, MAX_EVENTS);
  } catch (error) {
    console.error("Upcoming events could not be loaded:", error);
    return <HomeFeed events={[]} now={Date.now()} failed />;
  }

  return (
    <>
      <HomeHero events={heroEvents(events)} />
      <HomeFeed events={events} now={Date.now()} />
    </>
  );
}

/** Holds the place of the hero and the feed while the events load, so the page does not jump. */
export function HomeEventsSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-2 px-[5px] lg:px-0">
      <span className="sr-only">Loading events</span>
      <div className="hidden h-[460px] rounded-3xl bg-night-800 motion-safe:animate-pulse lg:block" />
      <div className="mx-[11px] mt-7 h-[330px] rounded-card bg-night-800 motion-safe:animate-pulse lg:mx-0 lg:mt-20 lg:h-[620px]" />
    </div>
  );
}
