import { CalendarPlus, ExternalLink } from "lucide-react";
import SpotButton from "@/app/components/event/SpotButton";
import Button from "@/app/components/ui/Button";
import { buildGoogleCalendarUrl } from "@/app/lib/google-calendar";
import type { EventInstance } from "@/app/types";

/** Null when the club set no limit, which is most events. */
function spotsLeft(event: EventInstance): number | null {
  return event.capacity > 0 ? Math.max(0, event.capacity - event.registered) : null;
}

/** Desktop: the ticket card in the side column. */
export function EventActionsCard({
  event,
  instagramUrl,
}: {
  event: EventInstance;
  instagramUrl: string | null;
}) {
  const left = spotsLeft(event);
  return (
    <section
      aria-label="Your spot"
      className="hidden flex-col gap-3 rounded-card bg-night-800 p-6 lg:flex"
    >
      {left !== null && (
        <p className="mb-1.5 flex items-baseline justify-between gap-4">
          <span className="font-display text-[22px] leading-tight font-bold">
            {left} {left === 1 ? "spot" : "spots"} left
          </span>
          <span className="text-haze-200">of {event.capacity}</span>
        </p>
      )}
      <SpotButton event={event} className="w-full" />
      <Button
        tone="outline"
        size="lg"
        href={buildGoogleCalendarUrl(event, event.organizerName)}
        external
      >
        <CalendarPlus className="h-5 w-5" aria-hidden="true" />
        Add to Google Calendar
      </Button>
      {instagramUrl && (
        <Button tone="ghost" size="lg" href={instagramUrl} external>
          View on Instagram
          <ExternalLink className="h-[18px] w-[18px]" aria-hidden="true" />
        </Button>
      )}
    </section>
  );
}

/** Phone: the same two actions, always in reach at the bottom of the screen. */
export function EventActionsBar({ event }: { event: EventInstance }) {
  const left = spotsLeft(event);
  return (
    <section
      aria-label="Your spot"
      className="sticky bottom-0 z-30 flex gap-2.5 bg-night-950 px-4 pt-3.5 pb-[max(18px,env(safe-area-inset-bottom))] lg:hidden"
    >
      <Button
        tone="ghost"
        size="lg"
        href={buildGoogleCalendarUrl(event, event.organizerName)}
        external
        aria-label="Add to Google Calendar"
        className="w-[58px] flex-none px-0!"
      >
        <CalendarPlus className="h-6 w-6" aria-hidden="true" />
      </Button>
      <SpotButton
        event={event}
        note={left === null ? undefined : `${left} of ${event.capacity} spots left`}
        className="flex-1"
      />
    </section>
  );
}
