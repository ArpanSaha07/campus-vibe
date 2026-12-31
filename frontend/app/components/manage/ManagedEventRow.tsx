"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import EventRow from "@/app/components/event/EventRow";
import Button from "@/app/components/ui/Button";
import { useDeleteEvent } from "@/app/hooks/useDeleteEvent";
import { eventWhen, placeOf } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** One of the club's events, with Edit and Delete. Delete asks once, in place. */
export default function ManagedEventRow({
  event,
  past,
  onDeleted,
}: {
  event: EventInstance;
  past: boolean;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const { remove, deleting, error } = useDeleteEvent(event.eventId, onDeleted);
  const count = `${event.registered.toLocaleString("en-US")} ${past ? "went" : "going"}`;

  return (
    <EventRow
      event={event}
      when={eventWhen(event)}
      detail={[placeOf(event).place, count].filter(Boolean).join(", ")}
      dimmed={past}
      stacked
      actions={
        asking ? (
          <div role="group" aria-label={`Delete ${event.title}`} className="w-full lg:w-auto">
            <p role="alert" className="mb-2 font-semibold lg:max-w-[260px]">
              {error ? (
                <span className="text-neon-red">{error}</span>
              ) : (
                "Delete this event for good?"
              )}
            </p>
            <div className="flex gap-2">
              <Button
                tone="danger"
                onClick={remove}
                disabled={deleting}
                className="max-lg:flex-1 max-lg:px-2!"
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </Button>
              <Button
                tone="white"
                onClick={() => setAsking(false)}
                disabled={deleting}
                className="max-lg:flex-1 max-lg:px-2!"
              >
                Keep it
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              tone="ghost"
              href={`/manage/${event.organizer}/events/${event.eventId}/edit`}
              aria-label={`Edit ${event.title}`}
              className="max-lg:flex-1"
            >
              <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
              Edit
            </Button>
            <Button
              tone="ghost"
              onClick={() => setAsking(true)}
              aria-label={`Delete ${event.title}`}
              className="text-neon-red! max-lg:flex-1"
            >
              Delete
            </Button>
          </>
        )
      }
    />
  );
}
