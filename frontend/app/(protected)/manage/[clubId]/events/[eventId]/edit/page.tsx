"use client";

import { use, useEffect, useState } from "react";
import { getEventForEdit } from "@/app/lib/event";
import type { ApiEvent } from "@/app/types";
import EventForm from "@/app/components/event-form/EventForm";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import Page from "@/app/components/ui/Page";
import { useManageClub } from "@/app/lib/manage-club-context";

/**
 * Editing one of this club's events (CEM-10).
 *
 * Inside the manage layout, so access to the club is already resolved, but
 * without its header and menu: this is one form to finish or leave. The
 * backend re-checks `canManageEvent` on save. An event that belongs to another
 * club is answered as not found here, so a hand-edited URL cannot open another
 * club's event under this club's dashboard.
 */
export default function EditEventPage({
  params,
}: {
  params: Promise<{ clubId: string; eventId: string }>;
}) {
  const { clubId, eventId } = use(params);
  const { club } = useManageClub();
  const [event, setEvent] = useState<ApiEvent | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getEventForEdit(eventId)
      .then((found) => {
        if (!cancelled) setEvent(found);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (failed) {
    return (
      <Page width="site">
        <EmptyState
          title="This event didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      </Page>
    );
  }

  if (event === undefined) {
    return (
      <Page width="site">
        <p className="text-haze-200">Loading the event…</p>
      </Page>
    );
  }

  if (event === null || event.organizerId !== clubId) {
    return (
      <Page width="site">
        <EmptyState
          title="No such event"
          body="It may have been deleted, or it belongs to a different club."
          action={
            <Button href={`/manage/${clubId}/events`} tone="ghost">
              Back to events
            </Button>
          }
        />
      </Page>
    );
  }

  return <EventForm clubs={[club]} event={event} />;
}
