"use client";

import { Check } from "lucide-react";
import RegistrationClosed from "@/app/components/event/RegistrationClosed";
import RemindButton from "@/app/components/event/RemindButton";
import SignUpLinkButton from "@/app/components/event/SignUpLinkButton";
import { buttonClasses } from "@/app/components/ui/Button";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import { useNowPast } from "@/app/hooks/useNowPast";
import { hasEnded } from "@/app/lib/event-time";
import { registrationOf, registrationWhen } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/**
 * Save your spot, or You're going. Pressing it again gives the spot back. A full
 * event still lets the people who are going leave. An event whose club signs
 * people up on its own page gets a button that opens it instead. Before
 * registration opens it is Remind me, and it changes by itself. Once registration
 * has closed, whoever was in time can still set themselves as going.
 */
export default function SpotButton({
  event,
  note,
  sayWhen = true,
  className = "",
}: {
  event: EventInstance;
  /** A second line, such as how many spots are left. */
  note?: string;
  /** Whether Remind me also says when registration opens. */
  sayWhen?: boolean;
  className?: string;
}) {
  const { on, toggle, error, clearError } = useEventFlag(event, "going");
  const now = useNowPast(event.registrationOpensAt, event.registrationClosesAt, event.endTime);
  const ended = hasEnded(event, now);
  const registration = registrationOf(event, now);
  const notYet = registration === "upcoming" && !on;
  const full = !event.ticketUrl && event.capacity > 0 && event.registered >= event.capacity;
  const closed = ended || (!on && full);
  const label = ended
    ? "This event is over"
    : on
      ? "You're going"
      : full
        ? "Event is full"
        : "Save your spot";

  if (notYet && !ended) {
    const opens = `Opens ${registrationWhen(event.registrationOpensAt!)}`;
    return <RemindButton event={event} note={sayWhen ? opens : undefined} className={className} />;
  }

  if (registration === "closed" && !on && !ended && !full) {
    return (
      <>
        <RegistrationClosed event={event} onSetGoing={toggle} className={className} />
        <Toast message={error} onDismiss={clearError} />
      </>
    );
  }

  if (event.ticketUrl && !ended) {
    return (
      <>
        <SignUpLinkButton
          event={{ ...event, ticketUrl: event.ticketUrl }}
          going={on}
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
