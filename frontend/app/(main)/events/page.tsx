import type { Metadata } from "next";
import { listUpcomingEvents } from "@/app/lib/event";
import { searchClubs, searchEvents } from "@/app/lib/search";
import EventsAgenda from "@/app/components/events-page/EventsAgenda";
import PlannerStrip from "@/app/components/planner/PlannerStrip";
import SearchResults from "@/app/components/search-page/SearchResults";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import PageTitle from "@/app/components/ui/PageTitle";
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
  title: "What's on · CampusVibe",
  description: "Explore upcoming events on campus and join the fun.",
};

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

  if (!q) {
    return (
      <Page width="site" className="flex flex-col gap-4 lg:gap-6">
        <PageTitle size="lg">What&apos;s on</PageTitle>
        {events.length > 0 ? (
          <EventsAgenda events={events} now={Date.now()} />
        ) : (
          <EmptyState
            title="Nothing coming up yet"
            body="New events are added every day. Clubs are a good place to look meanwhile."
            action={<Button href="/clubs">Browse clubs</Button>}
          />
        )}
      </Page>
    );
  }

  const found = events.length + clubs.length > 0;
  return (
    <Page width="site" className="flex flex-col gap-4 max-lg:pt-2 lg:gap-6">
      <PageTitle>
        {found ? <>Results for &ldquo;{q}&rdquo;</> : <>Nothing matches &ldquo;{q}&rdquo;</>}
      </PageTitle>
      {found ? (
        // Keyed, so a new search starts on All again.
        <SearchResults key={q} events={events} clubs={clubs} />
      ) : (
        <EmptyState
          title="Try different words"
          body="Search looks for what you mean, not only the exact words."
          action={<Button href="/events">See all events</Button>}
        />
      )}
      <div className="mt-6 lg:mt-10">
        <PlannerStrip />
      </div>
    </Page>
  );
}
