"use client";

import { useEffect, useState } from "react";
import ClubGrid from "@/app/components/club/ClubGrid";
import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import EventRows from "@/app/components/event/EventRows";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { listUpcomingEvents } from "@/app/lib/event";
import { nextOfEach } from "@/app/lib/event-repeat";
import { useFollowedClubs } from "@/app/lib/followed-clubs-context";
import type { Club, EventInstance } from "@/app/types";

/** Enough to see what is next. The rest is on the club's own page. */
const MAX_COMING_UP = 6;

/**
 * The next events of the followed clubs, or nothing while there are none. It is
 * an extra under the list of clubs, so it stays away quietly if it fails.
 */
function ComingUp({ clubs }: { clubs: Club[] }) {
  const [events, setEvents] = useState<EventInstance[]>([]);
  useEffect(() => {
    let cancelled = false;
    listUpcomingEvents()
      .then((all) => !cancelled && setEvents(all))
      .catch((error) => console.error("Events of followed clubs could not be loaded:", error));
    return () => {
      cancelled = true;
    };
  }, []);

  const theirs = nextOfEach(events)
    .filter((event) => clubs.some((club) => club.clubId === event.organizer))
    .slice(0, MAX_COMING_UP);
  if (theirs.length === 0) return null;

  return (
    <section aria-labelledby="coming-up" className="mt-10 flex flex-col gap-3 lg:mt-16 lg:gap-5">
      <SectionTitle id="coming-up">Coming up from your clubs</SectionTitle>
      <EventRows events={theirs} />
      <div className="hidden grid-cols-3 gap-2 lg:grid">
        {theirs.map((event) => (
          <EventPhotoCard key={event.eventId} event={event} className="h-[340px]" />
        ))}
      </div>
    </section>
  );
}

// Sign-in is already enforced by (protected)/layout.tsx. The clubs come from
// FollowedClubsProvider, which the Follow buttons read as well, so an unfollow
// here takes the club off the list at once.
export default function MyClubsPage() {
  const { ready, clubs, failed } = useFollowedClubs();
  const following = ready && !failed && clubs.length > 0;

  return (
    <Page className="page-width pb-10 lg:pt-7 lg:pb-20">
      <ScreenTitle
        action={
          following && (
            <Button href="/clubs" className="max-lg:hidden">
              Find more clubs
            </Button>
          )
        }
      >
        My clubs
      </ScreenTitle>

      <div className="mt-2 lg:mt-6">
        {!ready ? (
          <p className="text-haze-200">Loading your clubs…</p>
        ) : failed ? (
          <EmptyState
            title="Your clubs didn't load"
            body="Something went wrong on our end. Refresh to try again."
          />
        ) : !following ? (
          <EmptyState
            title="No clubs yet"
            body="Follow a club and it shows up here, with everything it puts on."
            action={<Button href="/clubs">Find clubs to follow</Button>}
          />
        ) : (
          <>
            <ClubGrid clubs={clubs} columns={3} />
            <Button href="/clubs" className="mt-3.5 w-full lg:hidden">
              Find more clubs
            </Button>
            <ComingUp clubs={clubs} />
          </>
        )}
      </div>
    </Page>
  );
}
