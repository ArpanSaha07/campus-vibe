"use client";

import { useState } from "react";
import Button from "@/app/components/ui/Button";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { parseApiError } from "@/app/lib/auth-errors";
import { deleteEvent } from "@/app/lib/event";

/** Deletes an event, asking once first: its spots and bookmarks go with it. */
export default function DeleteEvent({
  eventId,
  onDeleted,
}: {
  eventId: string;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await deleteEvent(eventId);
    } catch (err) {
      setError(parseApiError(err, "The event was not deleted. Try again."));
      setDeleting(false);
      return;
    }
    // Past the write, never inside its try (BUG-045).
    try {
      await revalidateEvents();
    } catch {
      // The public pages catch up within five minutes.
    }
    onDeleted();
  }

  return (
    <section
      aria-label="Delete event"
      className="flex flex-col gap-4 rounded-card p-5 ring-[1.5px] ring-night-500 ring-inset lg:flex-row lg:items-center lg:gap-6 lg:px-8 lg:py-6"
    >
      <div className="flex-1 text-haze-200" role={asking ? "alert" : undefined}>
        <p>
          {asking
            ? "Delete this event for good? Everyone who said they are going or saved it loses it too."
            : "Deleting takes the event off CampusVibe."}
        </p>
        {error && <p className="mt-1 text-neon-red">{error}</p>}
      </div>
      {asking ? (
        <div className="flex flex-wrap gap-2">
          <Button tone="ghost" onClick={() => setAsking(false)} disabled={deleting}>
            Keep it
          </Button>
          <Button tone="danger" onClick={remove} disabled={deleting}>
            {deleting ? "Deleting…" : "Yes, delete it"}
          </Button>
        </div>
      ) : (
        <Button tone="ghost" className="text-neon-red!" onClick={() => setAsking(true)}>
          Delete event
        </Button>
      )}
    </section>
  );
}
