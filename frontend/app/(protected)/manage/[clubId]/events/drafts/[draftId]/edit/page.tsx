"use client";

import { use, useEffect, useState } from "react";
import EventForm from "@/app/components/event-form/EventForm";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import { getEventDraft, readDraftPhotos } from "@/app/lib/event-drafts";
import { useManageClub } from "@/app/lib/manage-club-context";
import type { EventDraft } from "@/app/types";

/** Working on an event that is not up yet, and publishing it. */
export default function EditDraftPage({
  params,
  searchParams,
}: {
  params: Promise<{ clubId: string; draftId: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { clubId, draftId } = use(params);
  // Opened from the drafts of every club, which is then the way back.
  const fromAllClubs = use(searchParams).from === "all";
  const { club } = useManageClub();
  const [loaded, setLoaded] = useState<{ draft: EventDraft; photos: string[] } | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getEventDraft(draftId)
      .then(async (draft) => draft && { draft, photos: await readDraftPhotos(draft) })
      .then((found) => !cancelled && setLoaded(found))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [draftId]);

  if (loaded && loaded.draft.clubId === clubId) {
    return (
      <EventForm
        clubs={[club]}
        draft={loaded.draft}
        draftPhotos={loaded.photos}
        backTo={fromAllClubs ? "/manage?tab=drafts" : undefined}
      />
    );
  }

  return (
    <Page width="site">
      {failed ? (
        <EmptyState
          title="This draft didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      ) : loaded === undefined ? (
        <p className="text-haze-200">Loading the draft…</p>
      ) : (
        <EmptyState
          title="No such draft"
          body="It may have been published or deleted, or it belongs to a different club."
          action={
            <Button href={`/manage/${clubId}/events`} tone="ghost">
              Back to events
            </Button>
          }
        />
      )}
    </Page>
  );
}
