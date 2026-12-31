
import { eventPath } from "@/app/lib/event-path";
import Image from "next/image";
import Link from "next/link";
import SpotButton from "@/app/components/event/SpotButton";
import Slideshow from "@/app/components/home/Slideshow";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventWhen, placeOf, titleSize } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** Desktop only. Up to three events, big, one at a time. Opens on the promoted one. */
export default function HomeHero({ events }: { events: EventInstance[] }) {
  if (events.length === 0) return null;
  const promoted = Math.max(events.findIndex((event) => event.promoted), 0);

  return (
    <Slideshow
      label="Featured events"
      initial={promoted}
      className="hidden h-[460px] rounded-3xl lg:block"
      slides={events.map((event, index) => ({
        key: event.eventId,
        name: event.title,
        content: <HeroSlide event={event} first={index === promoted} />,
      }))}
    />
  );
}

function HeroSlide({ event, first }: { event: EventInstance; first: boolean }) {
  return (
    <div className="relative isolate flex h-full items-center">
      <Image
        src={event.images[0] || FALLBACK_EVENT_IMAGE}
        alt=""
        fill
        preload={first}
        // Not lazy: a slide off to the side would arrive without its photo.
        loading={first ? undefined : "eager"}
        // A phone never shows this, and 1px keeps it from fetching the photo.
        sizes="(max-width: 1023px) 1px, 1344px"
        className="-z-10 object-cover"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-r from-night-900 via-night-900/75 to-night-900/0"
      />
      <div className="flex max-w-[720px] flex-col items-start gap-3.5 px-14">
        <p className="text-[22px] leading-tight font-semibold text-neon-yellow">
          {eventWhen(event)}, {placeOf(event).place}
        </p>
        <h2
          className={`font-display leading-[1.05] font-black text-balance ${titleSize(event.title, "text-[68px]", "text-5xl", "text-4xl")}`}
        >
          <Link href={eventPath(event)} className="line-clamp-3 pb-1 hover:underline">
            {event.title}
          </Link>
        </h2>
        {event.details && <p className="line-clamp-2 max-w-[500px] text-[19px]">{event.details}</p>}
        <SpotButton event={event} className="mt-3" />
      </div>
    </div>
  );
}

/*
 * The event tiles that sat under the banner, turned off on 2026-12-29 (Arpan):
 * the dots do their job now. To bring them back, lift Slideshow's index up to
 * HomeHero as `selected` and `setSelected`, make this file a client component,
 * and render this after the banner. HUES and LIT are in lib/hues.
 *
 * const COLUMNS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4"];
 *
 * {events.length > 1 && (
 *   <div
 *     role="group"
 *     aria-label="Pick an event"
 *     className={`mt-2 grid auto-rows-[96px] gap-2 ${COLUMNS[events.length]}`}
 *   >
 *     {events.map((item, index) => {
 *       const on = index === selected;
 *       return (
 *         <button
 *           key={item.eventId}
 *           type="button"
 *           onClick={() => setSelected(index)}
 *           aria-pressed={on}
 *           className={`flex min-w-0 cursor-pointer flex-col justify-center gap-0.5 rounded-control px-[22px] text-left ${
 *             on
 *               ? `${LIT[HUES[(index + 3) % HUES.length]]} text-night-900`
 *               : "bg-night-700 text-white hover:bg-night-600"
 *           }`}
 *         >
 *           <span className="text-sm font-semibold">{eventWhen(item)}</span>
 *           <span className="w-full truncate font-display text-[19px] leading-tight font-bold">
 *             {item.title}
 *           </span>
 *         </button>
 *       );
 *     })}
 *   </div>
 * )}
 */
