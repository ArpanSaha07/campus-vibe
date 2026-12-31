import Image from "next/image";
import Link from "next/link";
import EventPoster from "@/app/components/event/EventPoster";
import InviteButton from "@/app/components/event/InviteButton";
import SaveHeart from "@/app/components/event/SaveHeart";
import BackButton from "@/app/components/ui/BackButton";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { isOngoing } from "@/app/lib/event-time";
import { titleSize } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/** The photo with the title over it, and what you can do with the event. */
export default function EventHero({
  event,
  imported,
  preview = false,
}: {
  event: EventInstance;
  /** Read from Instagram: a poster, shown whole instead of cropped. */
  imported: boolean;
  /** In a form's preview: nothing to press, and nowhere to go. */
  preview?: boolean;
}) {
  const src = event.images[0] || FALLBACK_EVENT_IMAGE;
  const sizes = "(max-width: 1440px) 100vw, 1344px";

  return (
    <section className="relative isolate flex min-h-[400px] flex-col justify-end lg:min-h-[460px]">
      {/* The photo is clipped here and not on the section, which the invite
          panel has to be able to hang out of. */}
      <div className="absolute inset-0 -z-10 overflow-hidden lg:rounded-t-3xl lg:rounded-b-[10px]">
        {imported ? (
          <EventPoster src={src} alt="" sizes={sizes} priority />
        ) : (
          <Image src={src} alt="" fill preload sizes={sizes} className="object-cover" />
        )}
        <div aria-hidden="true" className="photo-fade absolute inset-x-0 bottom-0 h-3/4" />
      </div>

      {!preview && (
        <>
          <BackButton className="absolute top-4 left-4 h-11 w-11 bg-night-900 lg:hidden" />
          {/* Above the title, so a long one never runs under the open panel. */}
          <div className="absolute top-4 right-4 z-10 flex lg:top-5 lg:right-5">
            <InviteButton event={event} className="h-11 rounded-l-xl lg:h-12" />
            <SaveHeart event={event} className="h-11 w-11 rounded-r-xl lg:h-12 lg:w-12" />
          </div>
        </>
      )}

      <div className="flex flex-col items-start gap-2.5 px-4 pt-24 pb-6 lg:px-12 lg:pb-9">
        {isOngoing(event) && (
          <span className="rounded-lg bg-neon-yellow px-3 py-1 font-bold text-night-900">
            Happening now
          </span>
        )}
        <h1
          className={`max-w-[1100px] font-display font-black tracking-[-0.02em] break-words hyphens-auto ${titleSize(
            event.title,
            "text-[50px] leading-none lg:-ml-1 lg:text-[104px]",
            "text-4xl leading-[1.05] lg:text-[68px]",
            "text-[26px] leading-[1.1] lg:text-5xl",
          )}`}
        >
          {event.title}
        </h1>
        <p className="text-lg lg:text-[21px]">
          by{" "}
          {preview ? (
            <span className="font-bold">{event.organizerName}</span>
          ) : (
            <Link href={`/clubs/${event.organizer}`} className="font-bold hover:underline">
              {event.organizerName}
            </Link>
          )}
        </p>
      </div>
    </section>
  );
}
