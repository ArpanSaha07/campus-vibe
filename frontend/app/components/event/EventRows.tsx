import EventRow from "@/app/components/event/EventRow";
import SaveHeart from "@/app/components/event/SaveHeart";
import { isOngoing } from "@/app/lib/event-time";
import { eventWhen } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** The phone's list of events, each with a heart. A wide screen has photo cards instead. */
export default function EventRows({
  events,
  when = eventWhen,
  now,
}: {
  events: EventInstance[];
  /** The time alone under a day's heading. */
  when?: (event: EventInstance) => string;
  now?: Date;
}) {
  return (
    <div className="flex flex-col gap-1.5 lg:hidden">
      {events.map((event) => (
        <EventRow
          key={event.eventId}
          event={event}
          when={isOngoing(event, now) ? "Happening now" : when(event)}
          actions={<SaveHeart event={event} tone="quiet" className="h-11 w-11 rounded-control" />}
        />
      ))}
    </div>
  );
}
