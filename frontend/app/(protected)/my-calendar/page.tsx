"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import DaySheet from "@/app/components/my-calendar/DaySheet";
import EventMonth from "@/app/components/my-calendar/EventMonth";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import { getMyEvents } from "@/app/lib/event";
import { eventsOnDay } from "@/app/lib/month-events";
import { campusToday } from "@/app/lib/my-events";
import type { EventInstance } from "@/app/types";

// Sign-in is already enforced by (protected)/layout.tsx.

const pageClasses = "page-width pb-10 lg:pt-7 lg:pb-20";
const arrowClasses =
  "flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl hover:bg-night-600";

/** `2027-02` from the address, or this month on campus. */
function monthFrom(value: string | null): Date {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? "");
  const today = campusToday();
  return match
    ? new Date(Number(match[1]), Number(match[2]) - 1, 1)
    : new Date(today.getFullYear(), today.getMonth(), 1);
}

function MyCalendar() {
  const router = useRouter();
  // In the address, so coming back from an event opens the same month.
  const month = monthFrom(useSearchParams().get("month"));
  const [going, setGoing] = useState<EventInstance[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [openDay, setOpenDay] = useState<Date | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyEvents()
      // Saved is not a plan to go, so a saved event stays off (Arpan, 2027-01-01).
      .then((mine) => !cancelled && setGoing(mine.filter((one) => one.going).map((one) => one.event)))
      .catch((error) => {
        console.error("The calendar's events could not be loaded:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const dayEvents = useMemo(
    () => (openDay && going ? eventsOnDay(going, openDay) : []),
    [openDay, going],
  );

  function turn(by: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + by, 1);
    const value = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
    router.replace(`/my-calendar?month=${value}`, { scroll: false });
  }

  return (
    <Page className={pageClasses}>
      <div className="lg:flex lg:items-center lg:justify-between lg:gap-6">
        <ScreenTitle>My calendar</ScreenTitle>
        <div className="flex min-h-14 items-center gap-0.5 max-lg:-mr-2 lg:gap-1.5">
          <h2
            aria-live="polite"
            className="font-display text-xl leading-tight font-bold max-lg:flex-1 lg:mr-3.5 lg:text-[30px]"
          >
            {month.toLocaleDateString("en-US", { month: "long" })}{" "}
            <span className="text-haze-200 max-lg:font-sans max-lg:text-[17px] max-lg:font-semibold">
              {month.getFullYear()}
            </span>
          </h2>
          <Button
            tone="ghost"
            size="sm"
            onClick={() => router.replace("/my-calendar", { scroll: false })}
          >
            Today
          </Button>
          <button type="button" onClick={() => turn(-1)} aria-label="Previous month" className={arrowClasses}>
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => turn(1)} aria-label="Next month" className={arrowClasses}>
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {failed ? (
        <div className="mt-5">
          <EmptyState
            title="Your calendar didn't load"
            body="Something went wrong on our end. Refresh to try again."
          />
        </div>
      ) : (
        <div className="lg:mt-7">
          <EventMonth month={month} events={going ?? []} onOpenDay={setOpenDay} />
          {going?.length === 0 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <p className="text-[17px] text-haze-100">
                Nothing here yet. Save your spot at an event and it shows up on its day.
              </p>
              <Button href="/events">Find events</Button>
            </div>
          )}
        </div>
      )}

      {openDay && <DaySheet day={openDay} events={dayEvents} onClose={() => setOpenDay(null)} />}
    </Page>
  );
}

export default function MyCalendarPage() {
  return (
    <Suspense
      fallback={
        <Page className={pageClasses}>
          <p className="text-haze-200">Loading your calendar…</p>
        </Page>
      }
    >
      <MyCalendar />
    </Suspense>
  );
}
