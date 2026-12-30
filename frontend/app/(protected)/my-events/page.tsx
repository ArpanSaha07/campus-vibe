"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getMyEvents } from "@/app/lib/event";
import {
  anchorRangeForTab,
  defaultAnchorForTab,
  formatShortDay,
  isAnchorAllowed,
  isMyEventsTab,
  isSameDay,
  selectMyEvents,
} from "@/app/lib/my-events";
import ClubEventTabButton, { type EventTab } from "@/app/components/club/ClubEventTabButtons";
import EmptyFloor from "@/app/components/my-events/EmptyFloor";
import EventDateFilter from "@/app/components/my-events/EventDateFilter";
import MyEventsList from "@/app/components/my-events/MyEventsList";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import type { MyEvent, MyEventsTab } from "@/app/types";

// Sign-in is already enforced by (protected)/layout.tsx, which also supplies
// the navbar and footer — this page renders the panel only.

const pageClasses = "page-width pb-10 lg:pt-7 lg:pb-20";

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
  // Every tab goes through selectMyEvents, the only definition of what a tab
  // contains, so a count can never disagree with the list under it.
  //
  // Counted at the current anchor even for the tabs that anchor is out of
  // range for, which is safe rather than lucky: out of range always means
  // looser than that tab's own bound, and isPastEvent enforces that bound
  // anyway — so each count already equals what selectTab's snap will show.
  const lists = useMemo(
    () =>
      myEvents && {
        going: selectMyEvents(myEvents, "going", anchor),
        saved: selectMyEvents(myEvents, "saved", anchor),
        past: selectMyEvents(myEvents, "past", anchor),
      },
    [myEvents, anchor],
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

  const anchorRange = anchorRangeForTab(tab);
  const today = defaultAnchorForTab(tab);

  let content;
  if (error) {
    content = (
      <EmptyState
        title="Your events didn't load"
        body="Something went wrong on our end. Refresh to try again."
      />
    );
  } else if (!lists) {
    content = <p className="text-haze-200">Loading your events…</p>;
  } else if (lists[tab].length > 0) {
    content = <MyEventsList events={lists[tab]} tab={tab} />;
  } else if (!isSameDay(anchor, today)) {
    content = (
      <EmptyState
        title={`Nothing ${tab === "past" ? "up to" : "from"} ${formatShortDay(anchor)}`}
        action={<Button onClick={() => setAnchor(today)}>Clear the date</Button>}
      />
    );
  } else {
    content = <EmptyFloor tab={tab} />;
  }

  return (
    <Page className={pageClasses}>
      <ScreenTitle
        action={
          <EventDateFilter
            value={anchor}
            onChange={setAnchor}
            min={anchorRange.min}
            max={anchorRange.max}
          />
        }
      >
        My events
      </ScreenTitle>

      <div className="mt-2 lg:mt-5">
        <ClubEventTabButton
          label="Which of your events"
          value={tab}
          onChange={selectTab}
          goingCount={lists?.going.length ?? null}
          savedCount={lists?.saved.length ?? null}
          pastCount={lists?.past.length ?? null}
        />
      </div>

      <div className="mt-5 lg:mt-8">{content}</div>
    </Page>
  );
}

export default function MyEventsPage() {
  return (
    <Suspense
      fallback={
        <Page className={pageClasses}>
          <p className="text-haze-200">Loading your events…</p>
        </Page>
      }
    >
      <MyEventsContent />
    </Suspense>
  );
}
