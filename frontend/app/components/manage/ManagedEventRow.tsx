"use client";

import { useState } from "react";
import { Pencil, UsersRound } from "lucide-react";
import EventRow from "@/app/components/event/EventRow";
import DeletePrompt from "@/app/components/manage/DeletePrompt";
import Button from "@/app/components/ui/Button";
import { useDeleteEvent } from "@/app/hooks/useDeleteEvent";
import { repeatText } from "@/app/lib/event-repeat";
import { eventWhen, signUpOf, turnout } from "@/app/lib/event-text";
import { waitingFor } from "@/app/lib/registration";
import type { EventCounts, EventInstance } from "@/app/types";

/**
 * One of the club's events, with who is going, Edit and Delete. Delete asks
 * once, in place.
 */
export default function ManagedEventRow({
  event,
  counts,
  past,
  onDeleted,
}: {
  event: EventInstance;
  /** Absent until it loads. */
  counts?: EventCounts;
  past: boolean;
  /** `following` when the later dates of a repeating event went too. */
  onDeleted: (following: boolean) => void;
}) {
  const [asking, setAsking] = useState(false);
  const { remove, deleting, error } = useDeleteEvent(event.eventId, onDeleted);
  const repeats = event.seriesId ? event.repeats : null;
  const count = turnout({ ...(counts ?? { going: event.registered }), waiting: waitingFor(event, counts) }, {
    past,
    signUp: signUpOf(event),
  });

  return (
    <EventRow
      event={event}
      when={eventWhen(event) + (repeats ? `. ${repeatText(repeats)}` : "")}
      detail={count}
      dimmed={past}
      stacked
      actions={
        asking ? (
          <DeletePrompt
            title={event.title}
            question={repeats ? "It has other dates. Delete which dates for good?" : "Delete this event for good?"}
            error={error}
            choices={
              repeats
                ? [
                    { label: "This date", onChoose: () => remove() },
                    { label: "This and later", onChoose: () => remove(true) },
                  ]
                : [{ label: "Yes, delete", onChoose: () => remove() }]
            }
            deleting={deleting}
            onKeep={() => setAsking(false)}
          />
        ) : (
          <>
            <Button
              tone="ghost"
              href={`/manage/${event.organizer}/events/${event.eventId}`}
              aria-label={`People going to ${event.title}`}
              className="max-lg:flex-1 max-lg:px-2!"
            >
              <UsersRound className="h-[18px] w-[18px]" aria-hidden="true" />
              People
            </Button>
            <Button
              tone="ghost"
              href={`/manage/${event.organizer}/events/${event.eventId}/edit`}
              aria-label={`Edit ${event.title}`}
              className="max-lg:flex-1 max-lg:px-2!"
            >
              <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
              Edit
            </Button>
            <Button
              tone="ghost"
              onClick={() => setAsking(true)}
              aria-label={`Delete ${event.title}`}
              className="text-neon-red! max-lg:flex-1 max-lg:px-2!"
            >
              Delete
            </Button>
          </>
        )
      }
    />
  );
}
