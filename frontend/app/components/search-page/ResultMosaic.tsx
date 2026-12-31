import EventPhotoCard from "@/app/components/event/EventPhotoCard";
import EventRows from "@/app/components/event/EventRows";
import type { EventInstance } from "@/app/types";

/** How many results the mosaic holds. The rest line up under it. */
const MOSAIC = 4;

/** Where each card sits, by how many there are, so a short list leaves no hole. */
const SPANS: Record<number, string[]> = {
  1: ["col-span-4 h-[460px]"],
  2: ["col-span-2 h-[460px]", "col-span-2 h-[460px]"],
  3: ["col-span-2 row-span-2", "col-span-2 h-[280px]", "col-span-2 h-[280px]"],
  4: ["col-span-2 row-span-2", "col-span-2 h-[280px]", "h-[280px]", "h-[280px]"],
};

/** Matching events, best first: the best one is the biggest. */
export default function ResultMosaic({ events }: { events: EventInstance[] }) {
  const mosaic = events.slice(0, MOSAIC);
  const more = events.slice(MOSAIC);
  const [best, ...others] = events;
  const spans = SPANS[mosaic.length];
  return (
    <>
      <div className="flex flex-col gap-1.5 lg:hidden">
        <EventPhotoCard event={best} size="feature" eager className="min-h-[300px]" />
        <EventRows events={others} />
      </div>
      <div className="hidden flex-col gap-2 lg:flex">
        <div className="grid grid-cols-4 gap-2">
          {mosaic.map((event, index) => (
            <EventPhotoCard
              key={event.eventId}
              event={event}
              eager={index === 0}
              size={index === 0 ? "feature" : "standard"}
              sizes={index < 2 ? "(max-width: 1023px) 1px, 700px" : "(max-width: 1023px) 1px, 340px"}
              // Only the big card has room for who runs it.
              showClub={index === 0}
              className={spans[index]}
            />
          ))}
        </div>
        {more.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {more.map((event) => (
              <EventPhotoCard key={event.eventId} event={event} showClub={false} className="h-[280px]" />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
