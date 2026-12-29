"use client";

import { Check } from "lucide-react";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import { hasEnded } from "@/app/lib/event-time";
import type { EventInstance } from "@/app/types";

/**
 * Save your spot, or You're going. Pressing it again gives the spot back. A full
 * event still lets the people who are going leave.
 */
export default function SpotButton({
  event,
  note,
  className = "",
}: {
  event: EventInstance;
  /** A second line, such as how many spots are left. */
  note?: string;
  className?: string;
}) {
  const { on, toggle, error, clearError } = useEventFlag(event, "going");
  const ended = hasEnded(event);
  const full = event.capacity > 0 && event.registered >= event.capacity;
  const closed = ended || (full && !on);
  const label = ended
    ? "This event is over"
    : on
      ? "You're going"
      : full
        ? "Event is full"
        : "Save your spot";

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={closed}
        aria-pressed={on}
        className={nightButtonClasses(closed ? "ghost" : on ? "yellow" : "pink", "lg", className)}
      >
        {on && !ended && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}
        <span className="flex flex-col">
          {label}
          {note && !closed && <span className="text-sm font-medium">{note}</span>}
        </span>
      </button>
      <Toast message={error} onDismiss={clearError} />
    </>
  );
}
