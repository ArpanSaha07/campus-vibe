import { CalendarDays, Clock, ExternalLink, MapPin, Ticket } from "lucide-react";
import type { ReactNode } from "react";
import { eventDaysBetween, formatEventClock, formatEventDay } from "@/app/lib/event-zone";
import { isFree, placeOf } from "@/app/lib/event-text";
import { LIT, type Hue } from "@/app/lib/hues";
import type { EventInstance } from "@/app/types";

/** `Today`, `Tomorrow`, `This week` or how far off it is. */
function dayNote(event: EventInstance, now: Date): string {
  const days = eventDaysBetween(now, event.dateTime);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days > 1 && days < 7) return "This week";
  return days < 0 ? "Already started" : `In ${days} days`;
}

/** The four floor tiles under the photo: day, time, place, price. */
export default function EventFacts({ event }: { event: EventInstance }) {
  const { place, room } = placeOf(event);
  const { dateTime, endTime } = event;
  const until =
    eventDaysBetween(dateTime, endTime) > 1
      ? `${formatEventDay(endTime)}, ${formatEventClock(endTime)}`
      : formatEventClock(endTime);

  return (
    <dl className="grid auto-rows-[minmax(104px,auto)] grid-cols-2 gap-1.5 px-4 lg:mt-2 lg:auto-rows-[minmax(96px,auto)] lg:grid-cols-4 lg:gap-2 lg:px-0">
      <Fact name="Day" hue="yellow" Icon={CalendarDays} note={dayNote(event, new Date())}>
        {formatEventDay(dateTime)}
      </Fact>
      <Fact name="Time" hue="cyan" Icon={Clock} note={`Until ${until}`}>
        {formatEventClock(dateTime)}
      </Fact>
      <Fact name="Place" hue="lavender" Icon={MapPin} note={room} mapUrl={event.location.mapUrl}>
        {place}
      </Fact>
      <Fact name="Price" hue="pink" Icon={Ticket} note={isFree(event) ? undefined : "Entry"}>
        {event.price || "Not listed"}
      </Fact>
    </dl>
  );
}

function Fact({
  name,
  hue,
  Icon,
  note,
  mapUrl,
  children,
}: {
  name: string;
  hue: Hue;
  Icon: typeof Clock;
  note?: string;
  /** Shows a link to the place on Google Maps. */
  mapUrl?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col justify-center gap-1.5 rounded-control px-4 py-3 text-night-900 lg:flex-row lg:items-center lg:justify-start lg:gap-4 lg:px-[22px] ${LIT[hue]}`}
    >
      <Icon className="h-6 w-6 flex-none lg:h-[30px] lg:w-[30px]" strokeWidth={2.2} aria-hidden="true" />
      <div className="min-w-0">
        <dt className="sr-only">{name}</dt>
        <dd>
          <span className="line-clamp-2 font-display text-lg max-[359px]:text-base leading-tight font-bold break-words lg:text-xl">
            {children}
          </span>
          {note && <span className="line-clamp-2 text-sm font-medium lg:text-base">{note}</span>}
          {mapUrl && (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="-mb-2 flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-2 hover:no-underline [--focus-ring:var(--color-night-900)]"
            >
              View on Google Maps
              <ExternalLink className="h-4 w-4 flex-none max-sm:hidden" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
        </dd>
      </div>
    </div>
  );
}
