"use client";

import { eventPath } from "@/app/lib/event-path";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { usePopover } from "@/app/hooks/usePopover";
import { ApiError } from "@/app/lib/api";
import { searchClubs, searchEvents } from "@/app/lib/search";
import { formatEventDay } from "@/app/lib/event-zone";
import type { Club, EventInstance } from "@/app/types";

const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;

/**
 * Debounced hybrid-search box with a typeahead panel (top events + clubs).
 * Enter always goes to the full results page: /events?q=…
 */
export default function SearchBox({
  className = "",
  autoFocus,
  initialQuery = "",
}: {
  className?: string;
  /** What the results page is showing, so it can be changed rather than typed again. */
  initialQuery?: string;
  /** For the phone, where the field appears because the search icon was tapped. */
  autoFocus?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [events, setEvents] = useState<EventInstance[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = usePopover(open, () => setOpen(false));
  const requestSeq = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // The words the page opened with are already answered by the page itself.
  const typed = useRef(false);
  const router = useRouter();

  useEffect(() => {
    if (!typed.current) return;
    const q = query.trim();
    if (q.length < MIN_QUERY_LENGTH) {
      // Bumped here too, or a request already in flight still matches the
      // sequence and re-opens the panel after the text was deleted.
      requestSeq.current++;
      setEvents([]);
      setClubs([]);
      setError(null);
      setOpen(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const seq = ++requestSeq.current;
    const timer = setTimeout(async () => {
      try {
        const [eventResults, clubResults] = await Promise.all([
          searchEvents(q, 5),
          searchClubs(q, 3),
        ]);
        if (seq !== requestSeq.current) return; // stale response
        setEvents(eventResults);
        setClubs(clubResults);
        setError(null);
        setOpen(true);
      } catch (err) {
        if (seq !== requestSeq.current) return;
        setEvents([]);
        setClubs([]);
        // A refused or failed search is not an empty one; saying "No matches"
        // tells the student the thing they want does not exist.
        setError(
          err instanceof ApiError && err.status === 429
            ? "Too many searches. Try again in a moment."
            : "Search is unavailable right now."
        );
        setOpen(true);
      } finally {
        if (seq === requestSeq.current) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  function goToResults(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    router.push(`/events?q=${encodeURIComponent(q)}`);
  }

  function change(next: string) {
    typed.current = true;
    setQuery(next);
  }

  const hasResults = events.length > 0 || clubs.length > 0;

  const resultClasses = "block rounded-xl px-3 py-2 hover:bg-night-600";
  const headingClasses = "px-3 pt-2 pb-1 text-sm font-semibold text-haze-200";

  return (
    <div ref={containerRef} className={`relative text-white ${className}`}>
      <form onSubmit={goToResults} role="search">
        <label className="flex h-12 cursor-text items-center gap-3 rounded-full bg-night-700 px-5 text-haze-200 field-shell">
          <Search className="h-5 w-5 flex-none" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="search"
            value={query}
            onChange={(e) => change(e.target.value)}
            onFocus={() => typed.current && query.trim().length >= MIN_QUERY_LENGTH && setOpen(true)}
            placeholder="Search events and clubs"
            aria-label="Search events and clubs"
            autoFocus={autoFocus}
            className="focus-ring-inherit h-full min-w-0 flex-1 bg-transparent text-base text-white placeholder-haze-200"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                change("");
                inputRef.current?.focus();
              }}
              aria-label="Clear the search"
              className="-mr-3 flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-full text-white hover:bg-night-600"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </label>
      </form>

      {open && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-card bg-night-800 shadow-panel">
          <div className="max-h-96 overflow-y-auto p-2">
            {loading && <p className="px-3 py-2 text-haze-200">Searching…</p>}

            {!loading && error && (
              <p role="status" className="px-3 py-2 text-haze-100">
                {error}
              </p>
            )}

            {!loading && !error && !hasResults && (
              <p className="px-3 py-2 text-haze-100">
                No matches for &ldquo;{query.trim()}&rdquo;
              </p>
            )}

            {!loading && events.length > 0 && (
              <section aria-label="Event results">
                <p className={headingClasses}>Events</p>
                {events.map((event) => (
                  <Link
                    key={event.eventId}
                    href={eventPath(event)}
                    onClick={() => setOpen(false)}
                    className={resultClasses}
                  >
                    <span className="line-clamp-1 font-semibold">{event.title}</span>
                    <span className="line-clamp-1 text-sm text-haze-200">
                      {[formatEventDay(event.dateTime), event.location.name]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </Link>
                ))}
              </section>
            )}

            {!loading && clubs.length > 0 && (
              <section aria-label="Club results">
                <p className={headingClasses}>Clubs</p>
                {clubs.map((club) => (
                  <Link
                    key={club.clubId}
                    href={`/clubs/${club.clubId}`}
                    onClick={() => setOpen(false)}
                    className={resultClasses}
                  >
                    <span className="line-clamp-1 font-semibold">{club.name}</span>
                  </Link>
                ))}
              </section>
            )}
          </div>

          {!loading && hasResults && (
            <button
              type="button"
              onClick={() => goToResults()}
              className="min-h-12 w-full cursor-pointer bg-night-600 px-5 text-left text-sm font-semibold hover:bg-night-500"
            >
              See all results for &ldquo;{query.trim()}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
