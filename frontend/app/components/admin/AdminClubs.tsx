"use client";

import { useEffect, useState } from "react";
import DeleteClub from "@/app/components/admin/DeleteClub";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import { inputClasses } from "@/app/components/ui/FormField";
import InitialsTile from "@/app/components/ui/InitialsTile";
import SectionTitle from "@/app/components/ui/SectionTitle";
import Toast from "@/app/components/ui/Toast";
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
  onDeleted: (clubId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState("");

  // A new search starts from a short list again.
  useEffect(() => setShowAll(false), [query]);

  const wanted = query.trim().toLowerCase();
  const matches = (clubs ?? [])
    .filter((club) => club.name.toLowerCase().includes(wanted) || club.clubId.includes(wanted))
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = showAll ? matches : matches.slice(0, SHOWN);

  return (
    <section className="mt-12 flex flex-col gap-5 lg:mt-16">
      <SectionTitle size="md" subtitle="Open a club's dashboard, or delete a club and its events for good.">
        Clubs
      </SectionTitle>

      {failed ? (
        <EmptyState title="Clubs didn't load" body="The server didn't answer. Refresh to try again." />
      ) : clubs === null ? (
        <p className="text-sm text-haze-200">Loading clubs…</p>
      ) : (
        <>
          <input
            type="search"
            aria-label="Search clubs by name"
            placeholder="Search clubs by name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${inputClasses} lg:max-w-md`}
          />
          {matches.length === 0 && <p className="text-haze-200">No club matches that name.</p>}
          <ul className="flex flex-col gap-1.5">
            {shown.map((club) => (
              <li
                key={club.clubId}
                className="flex flex-wrap items-center gap-3 rounded-row bg-night-800 py-2.5 pr-2.5 pl-3"
              >
                <InitialsTile name={club.name} image={club.logo} className="h-11 w-11 text-sm" />
                <span className="min-w-0 flex-1 basis-40 font-semibold break-words">{club.name}</span>
                <span className="flex gap-1.5">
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
                    onDeleted={() => {
                      setNotice(`${club.name} was deleted.`);
                      onDeleted(club.clubId);
                    }}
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

      <Toast message={notice || null} tone="success" onDismiss={() => setNotice("")} />
    </section>
  );
}
