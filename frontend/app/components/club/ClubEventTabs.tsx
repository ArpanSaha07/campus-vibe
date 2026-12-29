"use client";

import { useState } from "react";
import EventGrid from "@/app/components/event/EventGrid";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import ClubEventTabButton, { type EventTab } from "@/app/components/club/ClubEventTabButtons";
import SectionTitle from "@/app/components/ui/SectionTitle";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import type { EventInstance } from "@/app/types";

/**
 * Upcoming / Past switch for a club's events.
 *
 * Split out of the club page so that page can be a Server Component: this
 * `useState` was the only thing keeping the whole route on the client, and with
 * it gone the club itself can be fetched and 404'd server-side.
 *
 * Both lists arrive whole and already split and sorted by the page, so the
 * counts are plain lengths — there is no loading state to pass `null` for,
 * unlike the manage screen which fetches its own.
 */
export default function ClubEventTabs({
  clubName,
  upcomingEvents,
  pastEvents,
}: {
  clubName: string;
  upcomingEvents: EventInstance[];
  pastEvents: EventInstance[];
}) {
  // Widened to the pills' own union: a narrower setter is not assignable to
  // their onChange. Only Upcoming and Past are ever drawn here.
  const [tab, setTab] = useState<EventTab>("upcoming");

  // The page sorts soonest-first, so the head of the list is the next thing
  // this club is doing — which is the one fact a visitor came for. It is
  // promoted out of the grid rather than left to be found in it.
  const [next, ...later] = upcomingEvents;

  return (
    <section className="mt-8">
      {/* No moreHref: "Explore more events" pointed at /events, which is the
          one place a reader of this section has not asked to go. */}
      <SectionTitle>Events</SectionTitle>

      <div className="mt-4">
        <ClubEventTabButton
          value={tab}
          onChange={setTab}
          upcomingCount={upcomingEvents.length}
          pastCount={pastEvents.length}
        />
      </div>

      {tab === "upcoming" ? (
        upcomingEvents.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="Nothing on the calendar yet"
              body={`Follow ${clubName} and we'll tell you as soon as they post something.`}
              action={
                <Button href="/events" tone="ghost">
                  Browse all events
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <h3 className="mt-8 text-lg font-semibold text-haze-100">Up next</h3>
            <div className="mt-3">
              <EventPhotoCard event={next} headingLevel="h4" size="feature" sizes="(max-width: 1023px) 100vw, 860px" className="min-h-[320px] lg:max-w-[860px] lg:min-h-[400px]" />
            </div>

            {later.length > 0 && (
              <>
                <h3 className="mt-8 text-lg font-semibold text-haze-100">Also coming up</h3>
                <div className="mt-3">
                  <EventGrid events={later} headingLevel="h4" />
                </div>
              </>
            )}
          </>
        )
      ) : pastEvents.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No past events yet" />
        </div>
      ) : (
        // No "up next" on Past: that label means "this is the one coming", so
        // repeating it over a finished season would be decoration.
        <div className="mt-8">
          <EventGrid events={pastEvents} />
        </div>
      )}
    </section>
  );
}
