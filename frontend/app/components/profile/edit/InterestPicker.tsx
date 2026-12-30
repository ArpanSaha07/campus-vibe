"use client";

import { useMemo, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { hueAt, LIT } from "@/app/lib/hues";
import FilterChip, { ChipRow } from "@/app/components/ui/FilterChip";
import { iconInputClasses } from "@/app/components/ui/FormField";
import SectionTitle from "@/app/components/ui/SectionTitle";

/**
 * Pick interests from a fixed catalogue: the chosen ones as lit tiles, and
 * under them one category at a time to add from.
 *
 * <strong>Chosen interests leave the lower list</strong>, so a chip there is
 * always something you can still add and a tile always something you can take
 * away.
 *
 * Typing searches every category, because someone after `chess` does not know
 * which one we filed it under. It matches anywhere in the name, so `games`
 * finds `Board games`.
 *
 * <strong>`selected` holds catalogue slugs, not labels.</strong> The label is
 * what gets revised, and keying on it would move everybody's choices every time
 * a word changed. Everything visible here is looked up from the fetched
 * catalogue.
 */
export default function InterestPicker({
  selected,
  onChange,
  title,
  description,
  max,
}: {
  selected: string[];
  onChange: (interests: string[]) => void;
  /** A heading of its own, where the picker is one question in a longer form. */
  title?: string;
  description?: string;
  /**
   * Optional ceiling. A profile has none: somebody interested in everything
   * only gets a busier feed, which is their business. A club has one, because a
   * club tagged with everything matches every student and quietly degrades
   * recommendations for all of them.
   */
  max?: number;
}) {
  const { interests, failed } = useInterestCatalogue();
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const bySlug = useMemo(
    () => new Map((interests ?? []).map((interest) => [interest.slug, interest])),
    [interests],
  );
  // The groups are the rows with no parent. Here they are only ever headings.
  const groups = useMemo(
    () => (interests ?? []).filter((interest) => interest.parentSlug === null),
    [interests],
  );

  const needle = query.trim().toLowerCase();
  const openCategory = category ?? groups[0]?.slug;
  const atLimit = max !== undefined && selected.length >= max;

  const available = (interests ?? []).filter(
    (interest) =>
      interest.parentSlug !== null &&
      !selected.includes(interest.slug) &&
      (needle ? interest.label.toLowerCase().includes(needle) : interest.parentSlug === openCategory),
  );

  return (
    <div>
      {title && <SectionTitle size="md">{title}</SectionTitle>}
      {description && <p className="mt-1 text-haze-200">{description}</p>}

      <p aria-live="polite" className={`font-semibold ${title ? "mt-4" : ""}`}>
        {selected.length > 0 ? `You picked ${selected.length}` : "Nothing picked yet"}
        {atLimit && (
          <span className="font-normal text-haze-200">
            , which is the most you can. Remove one to swap it out.
          </span>
        )}
      </p>

      {selected.length > 0 && (
        <ul className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-1.5">
          {selected.map((slug, index) => {
            // Falls back to the slug for an interest retired from the catalogue
            // since it was picked: hiding it would leave a choice they can
            // neither see nor remove.
            const label = bySlug.get(slug)?.label ?? slug;
            return (
              <li key={slug}>
                <button
                  type="button"
                  onClick={() => onChange(selected.filter((value) => value !== slug))}
                  aria-label={`Remove ${label}`}
                  className={`relative flex h-full min-h-[78px] w-full cursor-pointer items-end rounded-control px-3 pt-8 pb-2.5 text-left text-night-900 transition-[filter] hover:brightness-110 lg:min-h-24 ${LIT[hueAt(index)]}`}
                >
                  <X className="absolute top-2.5 right-2.5 h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                  <span
                    lang="en"
                    className="font-display min-w-0 text-[13px] min-[360px]:text-[15px] leading-tight font-bold break-words hyphens-auto"
                  >
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <label htmlFor="interest-search" className="mt-7 block font-semibold">
        Add more
      </label>
      <div className="relative mt-2">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-haze-200"
          aria-hidden="true"
        />
        <input
          id="interest-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search interests, like climbing"
          className={iconInputClasses}
        />
      </div>

      {groups.length > 0 && !needle && (
        <div className="mt-3">
          <ChipRow label="Kinds of interests">
            {groups.map((group) => (
              <FilterChip
                key={group.slug}
                selected={group.slug === openCategory}
                onClick={() => setCategory(group.slug)}
              >
                {group.label}
              </FilterChip>
            ))}
          </ChipRow>
        </div>
      )}

      {available.length > 0 ? (
        <ul aria-label="Interests to add" className="mt-3 flex flex-wrap gap-2">
          {available.map((interest) => (
            <li key={interest.slug}>
              <button
                type="button"
                disabled={atLimit}
                onClick={() => onChange([...selected, interest.slug])}
                aria-label={`Add ${interest.label}`}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control bg-night-600 px-4 text-left text-base font-semibold hover:bg-night-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-5 w-5 flex-none" aria-hidden="true" />
                {interest.label}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        /* Four ways to have nothing to add, and they need different answers. */
        <p className="mt-4 text-haze-200">
          {failed ? (
            <span className="font-semibold text-neon-red">
              The interest list didn&apos;t load. Refresh to try again.
            </span>
          ) : interests === null ? (
            "Loading interests…"
          ) : needle ? (
            "Nothing matches that. Try another word."
          ) : (
            "You have added everything here."
          )}
        </p>
      )}
    </div>
  );
}
