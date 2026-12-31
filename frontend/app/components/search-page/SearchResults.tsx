"use client";

import { useState } from "react";
import ClubGrid from "@/app/components/club/ClubGrid";
import ResultMosaic from "@/app/components/search-page/ResultMosaic";
import FilterChip, { ChipRow } from "@/app/components/ui/FilterChip";
import SectionTitle from "@/app/components/ui/SectionTitle";
import type { Club, EventInstance } from "@/app/types";

type Shown = "all" | "events" | "clubs";

/** What a search found: everything, or only its events or its clubs. */
export default function SearchResults({ events, clubs }: { events: EventInstance[]; clubs: Club[] }) {
  const [shown, setShown] = useState<Shown>("all");
  const tabs: { key: Shown; label: string; count: number }[] = [
    { key: "all", label: "All", count: events.length + clubs.length },
    { key: "events", label: "Events", count: events.length },
    { key: "clubs", label: "Clubs", count: clubs.length },
  ];

  return (
    <div className="flex flex-col gap-7 lg:gap-10">
      <ChipRow label="What to show">
        {tabs
          .filter(({ count }) => count > 0)
          .map(({ key, label, count }) => (
            <FilterChip key={key} selected={shown === key} onClick={() => setShown(key)}>
              {label} {count}
            </FilterChip>
          ))}
      </ChipRow>
      {shown !== "clubs" && events.length > 0 && (
        <section aria-labelledby="found-events" className="flex flex-col gap-3 lg:gap-5">
          <SectionTitle id="found-events">Events</SectionTitle>
          <ResultMosaic events={events} />
        </section>
      )}
      {shown !== "events" && clubs.length > 0 && (
        <section aria-labelledby="found-clubs" className="flex flex-col gap-3 lg:gap-5">
          <SectionTitle id="found-clubs">Clubs</SectionTitle>
          <ClubGrid clubs={clubs} />
        </section>
      )}
    </div>
  );
}
