"use client";

import { useEffect, useState } from "react";
import DraftRow from "@/app/components/manage/DraftRow";
import EmptyState from "@/app/components/ui/EmptyState";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { listImportedDrafts } from "@/app/lib/event-drafts";
import type { Club, EventDraft } from "@/app/types";

/**
 * Events from Instagram that only a platform admin can finish: nobody knows
 * whose they are, or nobody else runs the club.
 */
export default function AdminImportedDrafts({
  clubs,
  imports,
}: {
  /** For the clubs' names. Null while loading. */
  clubs: Club[] | null;
  /** Changes when an import finishes, which may have left more. */
  imports: number;
}) {
  const [drafts, setDrafts] = useState<EventDraft[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listImportedDrafts()
      .then((found) => {
        if (cancelled) return;
        setDrafts(found);
        setFailed(false);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [imports]);

  return (
    <section id="instagram-drafts" className="flex scroll-mt-6 flex-col gap-3.5 lg:gap-5">
      <SectionTitle>Events to check</SectionTitle>
      {failed ? (
        <EmptyState
          title="Events to check didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      ) : drafts === null ? (
        <p role="status" className="text-haze-200">
          Loading events…
        </p>
      ) : drafts.length === 0 ? (
        <EmptyState
          title="Nothing to check"
          body="When the Instagram import isn't sure which club an event belongs to, it lands here."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {drafts.map((draft) => (
            <li key={draft.id}>
              <DraftRow
                draft={draft}
                href={`/admin/drafts/${draft.id}`}
                clubName={clubs?.find(({ clubId }) => clubId === draft.clubId)?.name}
                onDeleted={() => setDrafts((prev) => prev?.filter(({ id }) => id !== draft.id) ?? null)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
