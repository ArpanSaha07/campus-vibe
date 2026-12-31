"use client";

import { useState } from "react";
import Button from "@/app/components/ui/Button";
import { useDeleteEvent } from "@/app/hooks/useDeleteEvent";

/** Deletes an event, asking once first: its spots and bookmarks go with it. */
export default function DeleteEvent({
  eventId,
  repeats,
  onDeleted,
}: {
  eventId: string;
  /** Whether it has later dates that could go with it. */
  repeats: boolean;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const { remove, deleting, error } = useDeleteEvent(eventId, onDeleted);

  return (
    <section
      aria-label="Delete event"
      className="flex flex-col gap-4 rounded-card p-5 ring-[1.5px] ring-night-500 ring-inset lg:flex-row lg:items-center lg:gap-6 lg:px-8 lg:py-6"
    >
      <div className="flex-1 text-haze-200" role={asking ? "alert" : undefined}>
        <p>
          {asking
            ? "Delete this event for good? Everyone who said they are going or saved it loses it too."
            : repeats
              ? "Delete this date, or this one and all later ones."
              : "Deleting takes the event off CampusVibe."}
        </p>
        {error && <p className="mt-1 text-neon-red">{error}</p>}
      </div>
      {asking ? (
        <div className="flex flex-wrap gap-2">
          <Button tone="ghost" onClick={() => setAsking(false)} disabled={deleting}>
            Keep it
          </Button>
          <Button tone="danger" onClick={() => remove()} disabled={deleting}>
            {deleting ? "Deleting…" : repeats ? "Delete this date" : "Yes, delete it"}
          </Button>
          {repeats && (
            <Button tone="danger" onClick={() => remove(true)} disabled={deleting}>
              Delete this and later dates
            </Button>
          )}
        </div>
      ) : (
        <Button tone="ghost" className="text-neon-red!" onClick={() => setAsking(true)}>
          Delete event
        </Button>
      )}
    </section>
  );
}
