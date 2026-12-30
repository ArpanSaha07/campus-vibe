import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import type { EventInstance } from "@/app/types";

/** Any plain list of events: one column on a phone, then two, then three. */
export default function EventGrid({
  events,
  headingLevel,
  showClub,
}: {
  events: EventInstance[];
  headingLevel?: "h2" | "h3" | "h4";
  /** Off on the club's own page. */
  showClub?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:gap-5 xl:grid-cols-3">
      {events.map((event, index) => (
        <EventPhotoCard
          key={event.eventId}
          event={event}
          headingLevel={headingLevel}
          showClub={showClub}
          eager={index === 0}
          className="min-h-[300px]"
        />
      ))}
    </div>
  );
}
