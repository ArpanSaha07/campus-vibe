import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import type { EventInstance } from "@/app/types";

/** The most events a full mosaic holds. */
export const MOSAIC_SIZE = 5;

/** With fewer than five there would be a hole in the mosaic, so they line up instead. */
const COLUMNS: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-2",
};

/** One big card and four small ones on desktop, a column on a phone. */
export default function EventMosaic({ events }: { events: EventInstance[] }) {
  const full = events.length >= MOSAIC_SIZE;
  return (
    <div
      className={`grid gap-3.5 lg:gap-5 ${full ? "lg:grid-cols-[1.5fr_1fr_1fr]" : COLUMNS[events.length]}`}
    >
      {events.slice(0, MOSAIC_SIZE).map((event, index) => {
        const feature = index === 0;
        return (
          <EventPhotoCard
            key={event.eventId}
            event={event}
            size={feature && (full || events.length === 1) ? "feature" : "standard"}
            sizes={feature ? "(max-width: 1023px) 100vw, 1000px" : undefined}
            eager={feature}
            className={
              feature
                ? `min-h-[330px] ${full ? "lg:row-span-2 lg:min-h-[620px]" : ""}`
                : "min-h-[230px] lg:min-h-[300px]"
            }
          />
        );
      })}
    </div>
  );
}
