import Link from "next/link";
import { chipClasses } from "@/app/components/ui/FilterChip";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { listSeries } from "@/app/lib/event";
import { eventPath } from "@/app/lib/event-path";
import { REPEAT_LABELS } from "@/app/lib/event-repeat";
import { eventWhen } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** Two months of a weekly event. */
const COUNT = 8;

/** The other dates of a repeating event. An extra: a failed request, and it is not there. */
export default async function MoreDates({ event }: { event: EventInstance }) {
  if (!event.seriesId || !event.repeats) return null;
  const dates = (await listSeries(event.seriesId).catch(() => [])).filter(
    ({ eventId }) => eventId !== event.eventId,
  );
  if (dates.length === 0) return null;
  const more = dates.length - COUNT;

  return (
    <section aria-labelledby="dates-title" className="flex flex-col gap-3 lg:gap-5">
      <SectionTitle id="dates-title">More dates</SectionTitle>
      <p className="text-[17px] text-haze-200">
        {event.repeats !== "CUSTOM" && `${REPEAT_LABELS[event.repeats]}. `}
        {more > 0 && `There are ${more} more after these. `}Each date has its own list of who is going.
      </p>
      <ul className="flex flex-wrap gap-2">
        {dates.slice(0, COUNT).map((date) => (
          <li key={date.eventId}>
            <Link href={eventPath(date)} className={`${chipClasses(false)} flex items-center`}>
              {eventWhen(date)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
