"use client";

import { use, useEffect, useState } from "react";
import EventForm from "@/app/components/event-form/EventForm";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import { useAuth } from "@/app/lib/auth-context";
import { getAllClubs } from "@/app/lib/club";
import { getEventDraft, readDraftPhotos } from "@/app/lib/event-drafts";
import { isAdmin } from "@/app/lib/user";
import type { Club, EventDraft } from "@/app/types";

/** An event from Instagram: a platform admin says whose it is, fills it in and publishes it. */
export default function CheckDraftPage({ params }: { params: Promise<{ draftId: string }> }) {
  const { draftId } = use(params);
  const { user } = useAuth();
  const admin = user !== null && isAdmin(user);
  const [loaded, setLoaded] = useState<{ draft: EventDraft; photos: string[]; clubs: Club[] } | null>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!admin) return;
    let cancelled = false;
    Promise.all([getEventDraft(draftId), getAllClubs()])
      .then(async ([draft, clubs]) => draft && { draft, clubs, photos: await readDraftPhotos(draft) })
      .then((found) => !cancelled && setLoaded(found))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [admin, draftId]);

  if (!user) return null;
  if (loaded) {
    return (
      <EventForm
        clubs={loaded.clubs
          .map(({ clubId, name, logo }) => ({ clubId, clubName: name, logo: logo ?? null }))
          .sort((a, b) => a.clubName.localeCompare(b.clubName))}
        draft={loaded.draft}
        draftPhotos={loaded.photos}
        picksClub
        backTo="/admin"
      />
    );
  }

  const back = (
    <Button href={admin ? "/admin" : "/"} tone="ghost">
      {admin ? "Back to admin" : "Back to home"}
    </Button>
  );
  return (
    <Page width="site">
      {!admin ? (
        <EmptyState title="Admins only" body="This page is for the CampusVibe team." action={back} />
      ) : failed ? (
        <EmptyState
          title="This event didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      ) : loaded === undefined ? (
        <p className="text-haze-200">Loading the event…</p>
      ) : (
        <EmptyState
          title="No such draft"
          body="It may have been published or deleted already."
          action={back}
        />
      )}
    </Page>
  );
}
