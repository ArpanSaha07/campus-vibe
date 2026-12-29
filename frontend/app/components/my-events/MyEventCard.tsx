import Image from "next/image";
import Link from "next/link";
import AddToCalendarLink from "@/app/components/event/AddToCalendarLink";
import SaveHeart from "@/app/components/event/SaveHeart";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { isOngoing } from "@/app/lib/event-time";
import { formatEventDateTime, isPastEvent, myEventStatus } from "@/app/lib/my-events";
import type { MyEvent } from "@/app/types";

const STATUS = {
  going: { label: "Going", classes: "bg-neon-yellow" },
  saved: { label: "Saved", classes: "bg-neon-pink" },
} as const;

const badge = "rounded-lg px-2.5 py-1 text-sm font-bold text-night-900";

/**
 * One of your events. Not `EventPhotoCard`, because here the question is what
 * you said about it and how to get it into your calendar, so the facts have a
 * panel of their own under the photo.
 */
export default function MyEventCard({ myEvent }: { myEvent: MyEvent }) {
  const { event } = myEvent;
  const status = STATUS[myEventStatus(myEvent)];
  const isPast = isPastEvent(event);

  return (
    <article
      aria-label="my-event-card"
      className="relative flex flex-col overflow-hidden rounded-card bg-night-800 transition-colors hover:bg-night-700"
    >
      <div className="relative h-44">
        <Image
          src={event.images[0] || FALLBACK_EVENT_IMAGE}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, 440px"
          className={`object-cover ${isPast ? "opacity-75" : ""}`}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className={`${badge} ${status.classes}`}>{status.label}</span>
          {isOngoing(event) && <span className={`${badge} bg-neon-green`}>Happening now</span>}
        </div>
        <SaveHeart event={event} className="absolute top-3 right-3 z-10 h-11 w-11 rounded-xl" />
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4 lg:p-5">
        <p className="font-semibold text-neon-yellow">{formatEventDateTime(event.dateTime)}</p>
        <h3 className="text-lg leading-tight font-bold break-words">
          {/* Covers the card; the heart and the calendar link sit above it. */}
          <Link
            href={`/events/${event.eventId}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            <span className="line-clamp-2">{event.title}</span>
          </Link>
        </h3>
        <p className="line-clamp-1 text-haze-200">{event.location.name}</p>
        <p className="line-clamp-1 text-haze-200">by {event.organizerName}</p>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-2">
          <p className="text-sm font-semibold">
            {event.registered} {isPast ? "attended" : "attending"}
          </p>
          {/* Nothing to put in a calendar once it is over. */}
          {!isPast && <AddToCalendarLink event={event} className="relative z-10" />}
        </div>
      </div>
    </article>
  );
}
