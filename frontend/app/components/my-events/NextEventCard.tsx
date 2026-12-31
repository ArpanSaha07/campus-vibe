
import { eventPath } from "@/app/lib/event-path";
import Image from "next/image";
import Link from "next/link";
import AddToCalendarLink from "@/app/components/event/AddToCalendarLink";
import { InviteIconButton } from "@/app/components/event/InviteButton";
import { buttonClasses } from "@/app/components/ui/Button";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { placeOf, titleSize } from "@/app/lib/event-text";
import { nextEventWhen } from "@/app/lib/my-events";
import type { EventInstance } from "@/app/types";

const button =
  "relative z-10 max-lg:min-h-12 max-lg:flex-1 max-lg:gap-1.5 max-lg:px-2 lg:min-h-[54px] lg:px-5";

/** The next event you are going to, as a banner over the rest of the list. */
export default function NextEventCard({ event }: { event: EventInstance }) {
  return (
    <article className="relative isolate flex min-h-[440px] flex-col justify-end overflow-hidden rounded-card bg-night-800 lg:min-h-[460px]">
      <Image
        src={event.images[0] || FALLBACK_EVENT_IMAGE}
        alt=""
        fill
        loading="eager"
        sizes="(max-width: 1023px) 100vw, 1344px"
        className="object-cover"
      />
      <div className="photo-fade z-[1] flex flex-col gap-4 px-[18px] pt-32 pb-[18px] lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:p-9 lg:pt-40">
        <div className="min-w-0">
          <p className="lit-yellow inline-block rounded-control px-3.5 py-1.5 text-base font-bold text-night-900 lg:text-lg">
            {nextEventWhen(event)}
          </p>
          <h2
            className={`font-display mt-3 leading-[1.05] font-black text-balance break-words ${titleSize(
              event.title,
              "text-[33px] lg:text-[64px]",
              "text-[28px] lg:text-5xl",
              "text-[22px] lg:text-4xl",
            )}`}
          >
            <Link
              href={eventPath(event)}
              className="after:absolute after:inset-0 after:content-['']"
            >
              <span className="line-clamp-3">{event.title}</span>
            </Link>
          </h2>
          <p className="mt-3 truncate text-[17px] lg:text-xl">{placeOf(event).place}</p>
        </div>
        <div className="flex flex-none gap-2 max-lg:flex-wrap">
          <AddToCalendarLink event={event} className={button} />
          <InviteIconButton
            event={event}
            label="Invite friends"
            className={buttonClasses("pink", "sm", `whitespace-nowrap lg:text-base ${button}`)}
          />
        </div>
      </div>
    </article>
  );
}
