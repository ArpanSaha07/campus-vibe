"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import DeleteClub from "@/app/components/admin/DeleteClub";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { IconInput } from "@/app/components/ui/FormField";
import InitialsTile from "@/app/components/ui/InitialsTile";
import SectionTitle from "@/app/components/ui/SectionTitle";
import type { Club } from "@/app/types";

const SHOWN = 10;

/** Every club on the platform, to open its dashboard or delete it. */
export default function AdminClubs({
  clubs,
  failed,
  onDeleted,
}: {
  /** Null while loading. */
  clubs: Club[] | null;
  failed: boolean;
  onDeleted: (club: Club) => void;
}) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  // A new search starts from a short list again.
  useEffect(() => setShowAll(false), [query]);

  const wanted = query.trim().toLowerCase();
  const matches = (clubs ?? [])
    .filter((club) => club.name.toLowerCase().includes(wanted) || club.clubId.includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = showAll ? matches : matches.slice(0, SHOWN);

  return (
    <section id="clubs" className="flex scroll-mt-6 flex-col gap-3.5 lg:gap-5">
      <SectionTitle>Clubs</SectionTitle>

      {failed ? (
        <EmptyState title="Clubs didn't load" body="The server didn't answer. Refresh to try again." />
      ) : clubs === null ? (
        <p role="status" className="text-haze-200">
          Loading clubs…
        </p>
      ) : (
        <>
          <div className="lg:max-w-md">
            <IconInput
              Icon={Search}
              type="search"
              aria-label="Search clubs by name"
              placeholder="Search clubs by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {matches.length === 0 && <p className="text-haze-200">No club matches that name.</p>}
          <ul className="flex flex-col gap-1.5">
            {shown.map((club) => (
              <li
                key={club.clubId}
                className="flex flex-wrap items-center gap-3 rounded-row bg-night-800 py-2.5 pr-2.5 pl-3"
              >
                <InitialsTile name={club.name} image={club.logo} className="h-11 w-11 text-sm" />
                <span className="min-w-0 flex-1 basis-40 font-semibold break-words">{club.name}</span>
                <span className="flex justify-between gap-1.5 max-sm:w-full">
                  <Button
                    tone="ghost"
                    size="sm"
                    href={`/manage/${club.clubId}`}
                    aria-label={`Manage ${club.name}`}
                  >
                    Manage
                  </Button>
                  <DeleteClub
                    clubId={club.clubId}
                    name={club.name}
                    followers={club.followers}
                    size="sm"
                    onDeleted={() => onDeleted(club)}
                  />
                </span>
              </li>
            ))}
          </ul>
          {matches.length > shown.length && (
            <Button tone="ghost" className="self-start" onClick={() => setShowAll(true)}>
              Show all {matches.length} clubs
            </Button>
          )}
        </>
      )}
    </section>
  );
}
