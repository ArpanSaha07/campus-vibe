
import { eventPath } from "@/app/lib/event-path";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { placeOf } from "@/app/lib/event-text";
import { registrationNote } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/**
 * An event as a row: photo, when, title, place, and buttons at the end. For a
 * list of your own events, where the time matters more than the photo. The
 * title's link covers the row; `actions` sit above it.
 */
export default function EventRow({
  event,
  when,
  detail,
  actions,
  stacked = false,
  dimmed = false,
}: {
  event: EventInstance;
  /** The time alone under a day's heading, the day as well anywhere else. */
  when: string;
  /** In place of the venue and the price. */
  detail?: string;
  actions?: ReactNode;
  /** Puts wide buttons under the row on a phone. */
  stacked?: boolean;
  /** For an event that is over. */
  dimmed?: boolean;
}) {
  const note = registrationNote(event);
  return (
    <article className={`relative flex items-center gap-3.5 rounded-card bg-night-800 p-2.5 transition-colors hover:bg-night-700 lg:gap-6 lg:p-3 ${stacked ? "max-lg:flex-wrap" : ""}`}>
      <div
        className={`relative h-[92px] w-[92px] flex-none overflow-hidden rounded-control lg:h-[164px] ${
          stacked ? "lg:w-[164px] xl:w-[264px]" : "lg:w-[264px]"
        }`}
      >
        <Image
          src={event.images[0] || FALLBACK_EVENT_IMAGE}
          alt=""
          fill
          sizes="(max-width: 1023px) 92px, 264px"
          className={`object-cover ${dimmed ? "opacity-60" : ""}`}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 lg:gap-1.5">
        <p className="text-sm font-semibold text-neon-yellow lg:text-[17px]">{when}</p>
        <h3 className="font-display text-base leading-tight font-bold lg:text-[26px]">
          <Link
            href={eventPath(event)}
            className="after:absolute after:inset-0 after:content-['']"
          >
            <span className="line-clamp-2 break-words">{event.title}</span>
          </Link>
        </h3>
        <p className="truncate text-sm text-haze-200 lg:text-[17px]">
          {detail ?? [placeOf(event).place, event.price].filter(Boolean).join(", ")}
        </p>
        {note && <p className="text-sm font-semibold text-neon-cyan lg:text-base">{note}</p>}
      </div>
      {actions && (
        <div
          className={`relative z-10 flex flex-none gap-2 lg:pr-3 ${stacked ? "max-lg:w-full" : ""}`}
        >
          {actions}
        </div>
      )}
    </article>
  );
}
