import Link from "next/link";
import Sheet from "@/app/components/ui/Sheet";
import { eventPath } from "@/app/lib/event-path";
import { placeOf } from "@/app/lib/event-text";
import { formatEventClock } from "@/app/lib/event-zone";
import { FLAT, hueFor } from "@/app/lib/hues";
import { eventDays } from "@/app/lib/month-events";
import { formatShortDay, isSameDay } from "@/app/lib/my-events";
import type { EventInstance } from "@/app/types";

/** `7 PM`, or `Jan 22 to Jan 24` for an event of several days. */
function when(event: EventInstance): string {
  const { first, last } = eventDays(event);
  return isSameDay(first, last)
    ? formatEventClock(event.dateTime)
    : `${formatShortDay(first)} to ${formatShortDay(last)}`;
}

/** What a day of the calendar holds, with the names in full. */
export default function DaySheet({
  day,
  events,
  onClose,
}: {
  day: Date;
  events: EventInstance[];
  onClose: () => void;
}) {
  return (
    <Sheet
      title={day.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
      onClose={onClose}
    >
      <ul className="flex flex-col gap-2">
        {events.map((event) => (
          <li key={event.eventId}>
            <Link
              href={eventPath(event)}
              className="flex min-h-16 items-center gap-3.5 rounded-row bg-night-700 py-2.5 pr-3.5 pl-2.5 hover:bg-night-600"
            >
              <span
                aria-hidden="true"
                className={`w-3.5 flex-none self-stretch rounded-[5px] ${FLAT[hueFor(event.organizerName)]}`}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-tight font-bold break-words">{event.title}</span>
                <span className="mt-0.5 block text-sm text-haze-200">
                  {[event.organizerName, placeOf(event).place].filter(Boolean).join(", ")}
                </span>
              </span>
              <span className="flex-none text-sm font-semibold text-neon-yellow">{when(event)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
