import type { Metadata } from "next";
import { listUpcomingEvents } from "@/app/lib/event";
import { searchClubs, searchEvents } from "@/app/lib/search";
import EventGrid from "@/app/components/event/EventGrid";
import ClubGrid from "@/app/components/club/ClubGrid";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import PageTitle from "@/app/components/ui/PageTitle";
import SectionTitle from "@/app/components/ui/SectionTitle";
import type { Club, EventInstance } from "@/app/types";

// A Server Component. `?q=` arrives as the searchParams prop, so the list is
// fetched and rendered before anything is sent — no useSearchParams, no
// Suspense wrapper to work around it, and no "Loading events…" flash on a page
// whose whole job is to show events.
//
// There is no notFound() here on purpose: /events always exists. An empty
// result is an empty state, not a 404 — answering "no events match" with a 404
// would tell a crawler the search page itself is gone.
//
// A search shows clubs as well as events: the search box's dropdown lists both
// and links here as "See all results", so an events-only page answered
// "Nothing matches" right after the dropdown had shown matching clubs.

export const metadata: Metadata = {
  title: "Discover events · CampusVibe",
  description: "Explore upcoming events on campus and join the fun.",
};

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export default async function DiscoverEvents({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const raw = (await searchParams).q;
  // A repeated ?q= arrives as an array; take the first rather than rendering
  // "a,b" as the heading.
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";

  let events: EventInstance[];
  let clubs: Club[] = [];
  if (q) {
    [events, clubs] = await Promise.all([searchEvents(q, 50), searchClubs(q, 12)]);
  } else {
    events = await listUpcomingEvents();
  }

  const counts = [
    events.length > 0 && plural(events.length, "event"),
    clubs.length > 0 && plural(clubs.length, "club"),
  ].filter(Boolean);

  return (
    <Page width="site" className="flex flex-col gap-6 lg:gap-9">
      {q ? (
        <PageTitle
          intro={counts.length > 0 ? `${counts.join(" and ")} found, best matches first.` : undefined}
        >
          Results for &ldquo;{q}&rdquo;
        </PageTitle>
      ) : (
        <PageTitle intro="Explore upcoming events on campus and join the fun.">
          Discover events
        </PageTitle>
      )}

      {q && events.length === 0 && clubs.length === 0 && (
        <EmptyState
          title={`Nothing matches "${q}"`}
          body="Try different words. Search understands meaning, not just exact matches."
          action={<Button href="/events">Browse all events</Button>}
        />
      )}

      {!q && events.length === 0 && (
        <EmptyState
          title="Nothing coming up yet"
          body="New events are added every day. Clubs are a good place to look meanwhile."
          action={<Button href="/clubs">Browse clubs</Button>}
        />
      )}

      {events.length > 0 && (
        <section aria-label="Event results" className="flex flex-col gap-5">
          {q && <SectionTitle>Events</SectionTitle>}
          <EventGrid events={events} headingLevel={q ? "h3" : "h2"} />
        </section>
      )}

      {clubs.length > 0 && (
        <section aria-label="Club results" className="flex flex-col gap-5">
          <SectionTitle>Clubs</SectionTitle>
          <ClubGrid clubs={clubs} />
        </section>
      )}
    </Page>
  );
}
