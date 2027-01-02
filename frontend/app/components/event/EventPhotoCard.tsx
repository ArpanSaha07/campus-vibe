
import { eventPath } from "@/app/lib/event-path";
import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { InviteIconButton } from "@/app/components/event/InviteButton";
import SaveHeart from "@/app/components/event/SaveHeart";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { isOngoing } from "@/app/lib/event-time";
import { eventWhen, placeOf, titleSize } from "@/app/lib/event-text";
import { normaliseWebLink } from "@/app/lib/links";
import { registrationNote } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

const pill = "flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-3 text-sm";

/**
 * An event as a photo with its title over it. The whole card opens the event:
 * the title link stretches over it, and the two buttons sit above that link, so
 * no button is nested in an anchor. The height comes from `className`.
 */
export default function EventPhotoCard({
  event,
  size = "standard",
  headingLevel: Heading = "h3",
  sizes = "(max-width: 1023px) 100vw, 440px",
  eager = false,
  showClub = true,
  when = eventWhen(event),
  className = "",
}: {
  event: EventInstance;
  /** `mini` is the narrow card of a sideways row: one line of facts, no buttons. */
  size?: "feature" | "standard" | "mini";
  headingLevel?: "h2" | "h3" | "h4";
  sizes?: string;
  /** For a card on the first screen. The others load as they come near. */
  eager?: boolean;
  /** Off on the club's own page. */
  showClub?: boolean;
  /** The time alone under a day's heading, the day as well anywhere else. */
  when?: string;
  className?: string;
}) {
  const { place } = placeOf(event);
  const note = size === "mini" ? null : registrationNote(event);
  // Titles are often a whole sentence, and this typeface is wide.
  const titleClass = {
    feature: titleSize(
      event.title,
      "text-[33px] lg:text-[46px]",
      "text-[28px] lg:text-4xl",
      "text-[22px] lg:text-[28px]",
    ),
    standard: titleSize(event.title, "text-2xl lg:text-[23px]", "text-xl", "text-lg"),
    mini: titleSize(event.title, "text-xl", "text-lg", "text-base"),
  }[size];

  return (
    <article
      className={`relative isolate flex flex-col justify-end overflow-hidden rounded-card bg-night-800 text-white ${className}`}
    >
      <Image
        src={event.images[0] || FALLBACK_EVENT_IMAGE}
        alt=""
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        // A poster read from Instagram keeps its title at the top.
        className={`object-cover ${normaliseWebLink(event.sourceUrl) ? "object-top" : ""}`}
      />
      {size !== "mini" && (
        <div className="absolute top-3.5 right-3.5 z-10 flex flex-col overflow-hidden rounded-xl">
          <InviteIconButton event={event} />
          <SaveHeart event={event} />
        </div>
      )}

      {/* The fade belongs to the text, so it always reaches above the first line. */}
      <div
        className={`photo-fade z-[1] flex flex-col pt-28 ${size === "mini" ? "gap-0.5 px-4 pb-4" : "gap-1.5 px-5 pb-5 lg:gap-2"}`}
      >
        <p className="text-base font-semibold text-neon-yellow">
          {isOngoing(event) ? "Happening now" : when}
        </p>
        {note && <p className="text-base font-semibold text-neon-cyan">{note}</p>}
        <Heading className={`font-display leading-[1.12] font-black break-words ${titleClass}`}>
          <Link
            href={eventPath(event)}
            className="after:absolute after:inset-0 after:content-['']"
          >
            <span className="line-clamp-3">{event.title}</span>
          </Link>
        </Heading>
        {size === "mini" ? (
          <p className="truncate text-base">
            {[place, event.price].filter(Boolean).join(", ")}
          </p>
        ) : (
          <ul className="mt-1 flex flex-wrap gap-2">
            {showClub && (
              <li className={`${pill} max-w-full bg-white/16`}>
                <span className="truncate">{event.organizerName}</span>
              </li>
            )}
            <li className={`${pill} max-w-full bg-white/16`}>
              <MapPin className="h-3.5 w-3.5 flex-none" aria-hidden="true" />
              <span className="truncate">{place}</span>
            </li>
            {/* An imported event may not say what it costs. */}
            {event.price && (
              <li className={`${pill} flex-none bg-white font-bold text-night-900`}>{event.price}</li>
            )}
          </ul>
        )}
      </div>
    </article>
  );
}
