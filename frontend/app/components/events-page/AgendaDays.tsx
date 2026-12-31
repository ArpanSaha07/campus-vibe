import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import EventRows from "@/app/components/event/EventRows";
import type { AgendaDay } from "@/app/lib/agenda";
import { formatEventClock } from "@/app/lib/event-zone";
import { dayHeading } from "@/app/lib/my-events";

/** Events under their days: photo cards two across on desktop, rows on a phone. */
export default function AgendaDays({ days, today, now }: { days: AgendaDay[]; today: Date; now: Date }) {
  return (
    <div className="flex flex-col gap-7 lg:gap-9">
      {days.map(({ key, day, events }, dayIndex) => {
        const heading = dayHeading(day, today);
        return (
          <section
            key={key}
            aria-labelledby={`day-${key}`}
            className="flex flex-col gap-3 lg:grid lg:grid-cols-[196px_minmax(0,1fr)] lg:gap-6"
          >
            <h2
              id={`day-${key}`}
              className="flex items-baseline gap-2.5 lg:flex-col lg:gap-1.5 lg:pt-1.5"
            >
              <span className="font-display text-xl leading-tight font-bold lg:text-[23px]">
                {heading.name}
              </span>
              <span className="text-base text-haze-200 lg:text-lg">{heading.date}</span>
            </h2>
            <EventRows events={events} now={now} when={(event) => formatEventClock(event.dateTime)} />
            <div className="hidden grid-cols-2 gap-2 lg:grid">
              {events.map((event, index) => (
                <EventPhotoCard
                  key={event.eventId}
                  event={event}
                  when={formatEventClock(event.dateTime)}
                  eager={dayIndex === 0 && index === 0}
                  sizes="(max-width: 1023px) 1px, 1140px"
                  // An odd one out fills its row, so the floor has no hole.
                  className={`h-[310px] ${
                    events.length % 2 === 1 && index === events.length - 1 ? "col-span-2" : ""
                  }`}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
