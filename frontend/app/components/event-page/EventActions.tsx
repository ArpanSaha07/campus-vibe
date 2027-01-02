import SpotButton from "@/app/components/event/SpotButton";
import RegistrationPanel from "@/app/components/event/RegistrationPanel";
import CalendarButton from "@/app/components/event-page/CalendarButton";
import SpotNote from "@/app/components/event-page/SpotNote";
import { spotsLeft } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** Desktop: the ticket card in the side column. */
export function EventActionsCard({ event }: { event: EventInstance }) {
  const left = spotsLeft(event);
  return (
    <section
      aria-label="Your spot"
      className="hidden flex-col gap-3 rounded-card bg-night-800 p-6 lg:flex"
    >
      <RegistrationPanel event={event} className="mb-1.5" />
      {left !== null && (
        <p className="mb-1.5 flex items-baseline justify-between gap-4">
          <span className="font-display text-[22px] leading-tight font-bold">
            {left} {left === 1 ? "spot" : "spots"} left
          </span>
          <span className="text-haze-200">of {event.capacity}</span>
        </p>
      )}
      <SpotButton event={event} sayWhen={false} className="w-full" />
      <SpotNote event={event} />
      <CalendarButton event={event} />
    </section>
  );
}

/** Phone: the same two actions, always in reach at the bottom of the screen. */
export function EventActionsBar({ event }: { event: EventInstance }) {
  const left = spotsLeft(event);
  return (
    <section
      aria-label="Your spot"
      className="sticky bottom-0 z-30 flex flex-wrap items-end gap-x-2.5 gap-y-2 bg-night-950 px-4 pt-3.5 pb-[max(18px,env(safe-area-inset-bottom))] lg:hidden"
    >
      <CalendarButton event={event} iconOnly />
      <SpotButton
        event={event}
        note={left === null ? undefined : `${left} of ${event.capacity} spots left`}
        className="flex-1"
      />
      <SpotNote event={event} className="basis-full" />
    </section>
  );
}
