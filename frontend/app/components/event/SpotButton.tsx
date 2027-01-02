"use client";

import { Check } from "lucide-react";
import SignUpLinkButton from "@/app/components/event/SignUpLinkButton";
import { buttonClasses } from "@/app/components/ui/Button";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import { useNowPast } from "@/app/hooks/useNowPast";
import { hasEnded } from "@/app/lib/event-time";
import { registrationOf, registrationWhen, registrationWords } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/**
 * Save your spot, or You're going. Pressing it again gives the spot back. A full
 * event still lets the people who are going leave. An event whose club signs
 * people up on its own page gets a button that opens it instead. Before
 * registration opens the button says when it does, and becomes one by itself.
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
  const now = useNowPast(event.registrationOpensAt, event.registrationClosesAt, event.endTime);
  const ended = hasEnded(event, now);
  const registration = registrationOf(event, now);
  const notYet = registration === "upcoming" && !on;
  const full = !event.ticketUrl && event.capacity > 0 && event.registered >= event.capacity;
  const closed = ended || (!on && (full || registration !== "open"));
  const label = ended
    ? "This event is over"
    : on
      ? "You're going"
      : notYet
        ? `Opens ${registrationWhen(event.registrationOpensAt!)}`
        : full
          ? "Event is full"
          : registration === "closed"
            ? registrationWords(event).closed
            : "Save your spot";

  if (event.ticketUrl && !ended && !notYet) {
    return (
      <>
        <SignUpLinkButton
          event={{ ...event, ticketUrl: event.ticketUrl }}
          going={on}
          closed={registration === "closed"}
          onToggleGoing={toggle}
          className={className}
        />
        <Toast message={error} onDismiss={clearError} />
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={closed}
        aria-pressed={on}
        className={buttonClasses(closed ? "ghost" : on ? "yellow" : "pink", "lg", className)}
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
