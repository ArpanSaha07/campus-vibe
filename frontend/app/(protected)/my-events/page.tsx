"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getMyEvents } from "@/app/lib/event";
import {
  anchorRangeForTab,
  defaultAnchorForTab,
  groupMyEventsByDay,
  isAnchorAllowed,
  isMyEventsTab,
  selectMyEvents,
} from "@/app/lib/my-events";
import ClubEventTabButton, { type EventTab } from "@/app/components/club/ClubEventTabButtons";
import MyEventsList from "@/app/components/my-events/MyEventsList";
import EventDateFilter from "@/app/components/my-events/EventDateFilter";
import EmptyState from "@/app/components/ui/EmptyState";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import BackLink from "@/app/components/ui/BackLink";
import type { MyEvent, MyEventsTab } from "@/app/types";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer — this page renders the panel only.

function MyEventsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // The tab lives in the URL so it survives a refresh and the back button, and
  // so /my-events?tab=saved can be linked to directly.
  const tabParam = searchParams.get("tab");
  const tab: MyEventsTab = isMyEventsTab(tabParam) ? tabParam : "going";

  // Seeded from the tab in the URL. Every tab starts at today, which both
  // directions can reach now that an event is past when it ends.
  const [anchor, setAnchor] = useState(() => defaultAnchorForTab(tab));
  const [myEvents, setMyEvents] = useState<MyEvent[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyEvents()
      .then((events) => {
        if (!cancelled) setMyEvents(events);
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setMyEvents([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // All three tabs are served from one fetch, so switching tabs is instant.
  const groups = useMemo(
    () => (myEvents ? groupMyEventsByDay(selectMyEvents(myEvents, tab, anchor)) : []),
    [myEvents, tab, anchor],
  );

  // Going and Saved look forwards from the anchor, Past looks back from it, and
  // they share only today — so a date picked on one tab is often out of bounds
  // on the next. Snap to that tab's own default instead of leaving the list
  // anchored somewhere it cannot reach.
  function selectTab(next: EventTab) {
    // The pills speak a union wide enough for the manage screen too. This page
    // never draws Upcoming, so that value can only arrive from a bug — and
    // isMyEventsTab narrows the rest without a cast.
    if (!isMyEventsTab(next)) return;

    if (!isAnchorAllowed(anchor, next)) {
      setAnchor(defaultAnchorForTab(next));
    }
    router.replace(next === "going" ? "/my-events" : `/my-events?tab=${next}`, {
      scroll: false,
    });
  }

  // Every pill's count, not just the open tab's. Three passes over the list
  // where the page needs one, on purpose: selectMyEvents is the only
  // definition of what a tab contains, and a cheaper count-only variant would
  // be a second one, free to drift from it.
  //
  // Counted at the current anchor even for the tabs that anchor is out of
  // range for, which is safe rather than lucky: out of range always means
  // looser than that tab's own bound, and isPastEvent enforces that bound
  // anyway — so each count already equals what selectTab's snap will show.
  const counts = useMemo(
    () =>
      myEvents === null
        ? null
        : {
            going: selectMyEvents(myEvents, "going", anchor).length,
            saved: selectMyEvents(myEvents, "saved", anchor).length,
            past: selectMyEvents(myEvents, "past", anchor).length,
          },
    [myEvents, anchor],
  );

  const anchorRange = anchorRangeForTab(tab);

  return (
    <Page width="site">
      <BackLink href="/">Back to home</BackLink>

      <PageTitle className="mt-3">Your events</PageTitle>

      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ClubEventTabButton
          label="Which of your events"
          value={tab}
          onChange={selectTab}
          goingCount={counts?.going ?? null}
          savedCount={counts?.saved ?? null}
          pastCount={counts?.past ?? null}
        />
        <EventDateFilter
          value={anchor}
          onChange={setAnchor}
          min={anchorRange.min}
          max={anchorRange.max}
        />
      </div>

      <div className="mt-8">
        {error ? (
          <EmptyState
            title="Your events didn't load"
            body="Something went wrong on our end. Refresh to try again."
          />
        ) : myEvents === null ? (
          <p className="text-sm text-haze-200">Loading your events…</p>
        ) : (
          <MyEventsList groups={groups} tab={tab} />
        )}
      </div>
    </Page>
  );
}

export default function MyEventsPage() {
  return (
    <Suspense
      fallback={<Page width="site">
          <p className="text-haze-200">Loading your events…</p>
        </Page>}
    >
      <MyEventsContent />
    </Suspense>
  );
}
