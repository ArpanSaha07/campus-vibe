"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import AgendaDays from "@/app/components/events-page/AgendaDays";
import DayTiles from "@/app/components/events-page/DayTiles";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import FilterChip, { ChipRow } from "@/app/components/ui/FilterChip";
import { dayFromKey, dayKey, groupByAgendaDay } from "@/app/lib/agenda";
import { filterEmpty, filterEvents, type FilterKey } from "@/app/lib/event-filters";
import { eventCalendarDay } from "@/app/lib/event-zone";
import type { EventInstance } from "@/app/types";

const KINDS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "parties", label: "Parties" },
  { key: "free", label: "Free" },
  { key: "free-food", label: "Free food" },
  { key: "music", label: "Live music" },
  { key: "workshops", label: "Workshops" },
  { key: "outdoors", label: "Outdoors" },
];

/**
 * Every upcoming event under its day, with the days and the kinds over them.
 * Both choices live in the address, so they survive opening an event and coming
 * back, and a filtered list can be sent to a friend. They work on the list the
 * server already sent, so the address changes without asking for it again.
 */
export default function EventsAgenda({
  events,
  now,
}: {
  events: EventInstance[];
  /** The server's clock in ms, so the first client render groups the same way. */
  now: number;
}) {
  const params = useSearchParams();
  const clock = useMemo(() => new Date(now), [now]);
  const today = useMemo(() => eventCalendarDay(clock), [clock]);

  const kind = KINDS.find(({ key }) => key === params.get("kind"))?.key ?? "all";
  const asked = dayFromKey(params.get("day"));
  const chosen = asked && asked >= today ? asked : null;

  const everyDay = useMemo(() => groupByAgendaDay(events, today), [events, today]);
  const ofKind = useMemo(
    () => groupByAgendaDay(filterEvents(events, kind, clock), today),
    [events, kind, clock, today],
  );
  const shown = chosen ? ofKind.filter(({ key }) => key === dayKey(chosen)) : ofKind;
  const total = shown.reduce((sum, day) => sum + day.events.length, 0);

  function show(nextDay: Date | null, nextKind: FilterKey) {
    const query = new URLSearchParams();
    if (nextDay) query.set("day", dayKey(nextDay));
    if (nextKind !== "all") query.set("kind", nextKind);
    window.history.replaceState(null, "", query.size > 0 ? `/events?${query}` : "/events");
  }

  return (
    <>
      <div className="flex flex-col gap-2.5 lg:gap-3.5">
        <DayTiles
          today={today}
          chosen={chosen}
          onChoose={(day) => show(day, kind)}
          countOn={(key) => ofKind.find((day) => day.key === key)?.events.length ?? 0}
          hasEventsOn={(key) => everyDay.some((day) => day.key === key)}
        />
        <ChipRow label="Kind of event">
          {KINDS.map(({ key, label }) => (
            <FilterChip key={key} selected={kind === key} onClick={() => show(chosen, key)}>
              {label}
            </FilterChip>
          ))}
          {(chosen || kind !== "all") && (
            <button
              type="button"
              onClick={() => show(null, "all")}
              className="h-11 flex-none cursor-pointer px-2 text-base font-semibold text-haze-100 hover:text-white"
            >
              Show all
            </button>
          )}
        </ChipRow>
      </div>
      <p aria-live="polite" className="sr-only">
        {total} {total === 1 ? "event" : "events"}
      </p>
      <div className="mt-5 lg:mt-10">
        {shown.length > 0 ? (
          <AgendaDays days={shown} today={today} now={clock} />
        ) : (
          <EmptyState
            title={chosen ? "Nothing here that day" : filterEmpty(kind)}
            body={
              chosen ? "Try another day or another kind of event." : "Try another kind of event."
            }
            action={<Button onClick={() => show(null, "all")}>Show all events</Button>}
          />
        )}
      </div>
    </>
  );
}
