import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { listUpcomingEvents } from "@/app/lib/event";
import { eventDaysBetween } from "@/app/lib/event-zone";
import type { EventInstance } from "@/app/types";

const COUNT = 3;
const WEEK_DAYS = 7;

/** The upcoming events closest in time to this one, within a week either side. */
export function nearestEvents(events: EventInstance[], to: EventInstance): EventInstance[] {
  const distance = (e: EventInstance) => Math.abs(e.dateTime.getTime() - to.dateTime.getTime());
  return events
    .filter(
      (e) =>
        e.eventId !== to.eventId &&
        // Its other dates have a section of their own.
        (!e.seriesId || e.seriesId !== to.seriesId) &&
        Math.abs(eventDaysBetween(to.dateTime, e.dateTime)) < WEEK_DAYS,
    )
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, COUNT)
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
}

/** An extra: no events, or a failed request, and the section is not there. */
export default async function MoreThatWeek({ event }: { event: EventInstance }) {
  const events = nearestEvents(await listUpcomingEvents().catch(() => []), event);
  if (events.length === 0) return null;

  return (
    <section aria-labelledby="more-title" className="flex flex-col gap-4 pt-9 lg:gap-7 lg:pt-20">
      <div className="px-4 lg:px-0">
        <SectionTitle id="more-title" moreHref="/events" moreLabel="See all events">
          More that week
        </SectionTitle>
      </div>
      <div className="scrollbar-none flex gap-2.5 overflow-x-auto px-4 lg:hidden">
        {events.map((e) => (
          <EventPhotoCard
            key={e.eventId}
            event={e}
            size="mini"
            sizes="236px"
            className="h-[250px] w-[236px] flex-none"
          />
        ))}
      </div>
      <div className="hidden grid-cols-3 gap-5 lg:grid">
        {events.map((e) => (
          <EventPhotoCard key={e.eventId} event={e} className="min-h-[300px]" />
        ))}
      </div>
    </section>
  );
}
