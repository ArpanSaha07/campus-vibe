"use client";

import { useState } from "react";
import EventGrid from "@/app/components/event/EventGrid";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import EventRow from "@/app/components/event/EventRow";
import SaveHeart from "@/app/components/event/SaveHeart";
import ClubEventTabButton, { type EventTab } from "@/app/components/club/ClubEventTabButtons";
import SectionTitle from "@/app/components/ui/SectionTitle";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import { eventWhen } from "@/app/lib/event-text";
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

  const events = tab === "upcoming" ? upcomingEvents : pastEvents;

  return (
    <section
      aria-labelledby="club-events-title"
      className="flex flex-col gap-3.5 px-4 lg:gap-6 lg:px-0"
    >
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        <SectionTitle id="club-events-title">Events</SectionTitle>
        <ClubEventTabButton
          value={tab}
          onChange={setTab}
          upcomingCount={upcomingEvents.length}
          pastCount={pastEvents.length}
        />
      </div>

      {events.length > 0 ? (
        <ClubEvents events={events} past={tab === "past"} />
      ) : tab === "upcoming" ? (
        <EmptyState
          title="Nothing on the calendar yet"
          body={`Follow ${clubName} and we'll tell you as soon as they post something.`}
          action={
            <Button href="/events" tone="ghost">
              Browse all events
            </Button>
          }
        />
      ) : (
        <EmptyState title="No past events yet" />
      )}
    </section>
  );
}

/** How many sit beside the big card on desktop. */
const BESIDE = 2;

/**
 * What is next as a big photo. On desktop two more beside it and the rest in a
 * grid; on a phone the rest are rows. Past events get no big one: that says
 * this is the one coming.
 */
function ClubEvents({ events, past }: { events: EventInstance[]; past: boolean }) {
  const [next, ...others] = events;
  const beside = others.slice(0, BESIDE);
  const rest = others.slice(BESIDE);
  const rows = past ? events : others;

  return (
    <>
      <div className="flex flex-col gap-1.5 lg:hidden">
        {!past && (
          <EventPhotoCard
            event={next}
            size="feature"
            showClub={false}
            eager
            className="mb-1.5 min-h-[330px]"
          />
        )}
        {rows.map((event) => (
          <EventRow
            key={event.eventId}
            event={event}
            when={eventWhen(event)}
            dimmed={past}
            actions={
              !past && <SaveHeart event={event} className="h-11 w-11 rounded-control" />
            }
          />
        ))}
      </div>

      <div className="hidden flex-col gap-2 lg:flex">
        {past ? (
          <EventGrid events={events} showClub={false} />
        ) : (
          <>
            <div
              className={`grid gap-2 ${beside.length > 0 ? "grid-cols-[1.55fr_1fr]" : ""} ${
                beside.length === BESIDE ? "grid-rows-2" : ""
              }`}
            >
              <EventPhotoCard
                event={next}
                size="feature"
                showClub={false}
                sizes="(max-width: 1440px) 100vw, 1344px"
                eager
                className={`min-h-[528px] ${beside.length === BESIDE ? "row-span-2" : ""}`}
              />
              {beside.map((event) => (
                <EventPhotoCard key={event.eventId} event={event} showClub={false} sizes="540px" />
              ))}
            </div>
            {rest.length > 0 && <EventGrid events={rest} showClub={false} />}
          </>
        )}
      </div>
    </>
  );
}
