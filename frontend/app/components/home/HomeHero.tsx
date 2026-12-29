"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import SpotButton from "@/app/components/event/SpotButton";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventWhen, placeOf, titleSize } from "@/app/lib/event-text";
import { HUES, LIT } from "@/app/lib/hues";
import type { EventInstance } from "@/app/types";

const COLUMNS = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4"];

/**
 * Desktop only. One event at a time, big, with a floor tile per event to pick
 * it. Nothing moves on its own: a headline that changes while you read it is
 * the reason people skip carousels.
 */
export default function HomeHero({ events }: { events: EventInstance[] }) {
  const promoted = events.findIndex((event) => event.promoted);
  const [selected, setSelected] = useState(Math.max(promoted, 0));
  const event = events[selected];
  if (!event) return null;

  return (
    <section aria-label="Featured events" className="hidden lg:block">
      <div className="relative isolate flex h-[420px] items-center overflow-hidden rounded-t-3xl rounded-b-[10px]">
        <Image
          key={event.eventId}
          src={event.images[0] || FALLBACK_EVENT_IMAGE}
          alt=""
          fill
          preload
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
            <Link href={`/events/${event.eventId}`} className="line-clamp-3 pb-1 hover:underline">
              {event.title}
            </Link>
          </h2>
          {event.details && (
            <p className="line-clamp-2 max-w-[500px] text-[19px]">{event.details}</p>
          )}
          <SpotButton key={event.eventId} event={event} className="mt-3" />
        </div>
      </div>

      {events.length > 1 && (
        <div
          role="group"
          aria-label="Pick an event"
          className={`mt-2 grid auto-rows-[96px] gap-2 ${COLUMNS[events.length]}`}
        >
          {events.map((item, index) => {
            const on = index === selected;
            return (
              <button
                key={item.eventId}
                type="button"
                onClick={() => setSelected(index)}
                aria-pressed={on}
                className={`flex min-w-0 cursor-pointer flex-col justify-center gap-0.5 rounded-control px-[22px] text-left ${
                  on
                    ? `${LIT[HUES[(index + 3) % HUES.length]]} text-night-900`
                    : "bg-night-700 text-white hover:bg-night-600"
                }`}
              >
                <span className="text-sm font-semibold">{eventWhen(item)}</span>
                <span className="w-full truncate font-display text-[19px] leading-tight font-bold">
                  {item.title}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
