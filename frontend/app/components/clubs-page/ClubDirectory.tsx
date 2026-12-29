"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import ClubSectionList from "@/app/components/clubs-page/ClubSectionList";
import FilterChip, { ChipRow } from "@/app/components/night/FilterChip";
import NightButton from "@/app/components/night/NightButton";
import NightMessage from "@/app/components/night/NightMessage";
import { filterSections, type ClubSection } from "@/app/lib/club-directory";

/** Every club by category, narrowed by name and by category in the browser. */
export default function ClubDirectory({ sections }: { sections: ClubSection[] }) {
  const [query, setQuery] = useState("");
  const [slug, setSlug] = useState<string | null>(null);
  const shown = useMemo(() => filterSections(sections, slug, query), [sections, slug, query]);
  const narrowed = slug !== null || query.trim() !== "";
  const count = shown.reduce((total, section) => total + section.clubs.length, 0);

  function reset() {
    setQuery("");
    setSlug(null);
  }

  return (
    <>
      <div className="flex flex-col gap-3 px-4 pt-3.5 lg:gap-4 lg:px-0 lg:pt-7">
        <label className="flex h-[52px] cursor-text items-center gap-3.5 rounded-xl bg-night-700 px-[18px] text-haze-200 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-neon-lavender lg:w-[460px]">
          <Search className="h-5 w-5 flex-none" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter clubs by name"
            placeholder="Filter clubs by name"
            enterKeyHint="search"
            className="focus-ring-inherit h-full min-w-0 flex-1 bg-transparent text-[17px] text-white placeholder-haze-200"
          />
        </label>
        {sections.length > 1 && (
          <ChipRow label="Filter by category">
            <FilterChip selected={slug === null} onClick={() => setSlug(null)}>
              All clubs
            </FilterChip>
            {sections.map((section) => (
              <FilterChip
                key={section.slug}
                selected={slug === section.slug}
                onClick={() => setSlug(section.slug)}
              >
                {section.label}
              </FilterChip>
            ))}
          </ChipRow>
        )}
        <p role="status" className="sr-only">
          {narrowed && `${count} ${count === 1 ? "club" : "clubs"} found`}
        </p>
      </div>

      <div className="flex flex-col gap-9 px-4 pt-8 lg:gap-14 lg:px-0 lg:pt-12">
        {shown.map((section) => (
          <ClubSectionList key={section.slug} section={section} expanded={narrowed} />
        ))}
        {shown.length === 0 && (
          <NightMessage
            title={query.trim() ? `No club called "${query.trim()}"` : "No clubs here yet"}
            body="Check the spelling, or start its page below."
            action={<NightButton onClick={reset}>Show all clubs</NightButton>}
          />
        )}
      </div>
    </>
  );
}
