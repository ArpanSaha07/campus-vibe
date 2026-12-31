"use client";

import FilterChip from "@/app/components/ui/FilterChip";
import { useEventFormats } from "@/app/hooks/useEventFormats";

/**
 * What kind of thing an event is: Workshop, Panel, Screening.
 *
 * Not `InterestPicker`: there are twenty or so, so all of them show at once.
 * There is no event category anywhere: format is a tag. See decision D2 in
 * interests_and_categories.md.
 */
export default function EventFormatPicker({
  selected,
  onChange,
  max,
}: {
  selected: string[];
  onChange: (formats: string[]) => void;
  max: number;
}) {
  const { formats, failed } = useEventFormats();
  const atLimit = selected.length >= max;

  if (failed) {
    return (
      <p className="font-semibold text-neon-red">
        The list didn&apos;t load. Refresh to try again.
      </p>
    );
  }
  if (formats === null) return <p className="text-haze-200">Loading…</p>;

  return (
    <div>
      <div role="group" aria-label="What kind of event" className="flex flex-wrap gap-2">
        {formats.map(({ slug, label }) => {
          const chosen = selected.includes(slug);
          return (
            <FilterChip
              key={slug}
              selected={chosen}
              // A chosen one stays live at the limit, or there would be no way
              // to swap one out.
              disabled={!chosen && atLimit}
              onClick={() =>
                onChange(chosen ? selected.filter((value) => value !== slug) : [...selected, slug])
              }
            >
              {label}
            </FilterChip>
          );
        })}
      </div>
      {atLimit && (
        <p className="mt-3 text-haze-200">That is {max}, the most you can pick. Remove one to swap it out.</p>
      )}
    </div>
  );
}
