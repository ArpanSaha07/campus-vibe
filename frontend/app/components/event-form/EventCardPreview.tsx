import Image from "next/image";
import { MapPin } from "lucide-react";
import { eventWhen, placeOf, titleSize } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

const pill = "flex h-[30px] min-w-0 max-w-full items-center gap-1.5 rounded-lg px-[11px] text-sm font-semibold";

/** The event's card as it is being filled in. A picture, so hidden from screen readers. */
export default function EventCardPreview({
  event,
  timed,
}: {
  event: EventInstance;
  /** Whether a start has been picked. */
  timed: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="relative isolate flex min-h-[290px] flex-col justify-end overflow-hidden rounded-card bg-night-800 lg:min-h-[470px]"
    >
      <Image src={event.images[0]} alt="" fill loading="eager" sizes="440px" className="-z-10 object-cover" />
      <div className="photo-fade flex flex-col gap-2 px-5 pt-28 pb-5">
        <p className="font-semibold text-neon-yellow">{timed ? eventWhen(event) : "Day and time"}</p>
        <p
          lang="en"
          className={`font-display leading-[1.1] font-black break-words hyphens-auto ${titleSize(
            event.title,
            "text-3xl lg:text-[38px]",
            "text-2xl lg:text-[28px]",
            "text-lg lg:text-2xl",
          )}`}
        >
          {event.title}
        </p>
        <div className="mt-1 flex flex-wrap gap-[7px]">
          {event.organizerName && (
            <span className={`${pill} bg-white/16`}>
              <span className="truncate">{event.organizerName}</span>
            </span>
          )}
          <span className={`${pill} bg-white/16`}>
            <MapPin className="h-3.5 w-3.5 flex-none" />
            <span className="truncate">{placeOf(event).place}</span>
          </span>
          {event.price && (
            <span className={`${pill} bg-white font-bold text-night-900`}>{event.price}</span>
          )}
        </div>
      </div>
    </div>
  );
}
