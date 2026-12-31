"use client";

import { useState } from "react";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { parseApiError } from "@/app/lib/auth-errors";
import { deleteEvent } from "@/app/lib/event";

/** Deletes an event for good, or it and the later dates it repeats on. Ask before calling `remove`. */
export function useDeleteEvent(eventId: string, onDeleted: (following: boolean) => void) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove(following = false) {
    setDeleting(true);
    setError("");
    try {
      await deleteEvent(eventId, following);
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
    onDeleted(following);
  }

  return { remove, deleting, error };
}
