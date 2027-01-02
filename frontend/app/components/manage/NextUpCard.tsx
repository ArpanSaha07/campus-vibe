import Image from "next/image";
import { Pencil, UsersRound } from "lucide-react";
import { InviteIconButton } from "@/app/components/event/InviteButton";
import Button, { buttonClasses } from "@/app/components/ui/Button";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventWhen, spotsLeft, titleSize, signUpOf, turnout } from "@/app/lib/event-text";
import { waitingFor } from "@/app/lib/registration";
import type { EventCounts, EventInstance } from "@/app/types";

/** The club's next event as its team sees it: who is coming, Edit and Share. */
export default function NextUpCard({
  event,
  counts,
}: {
  event: EventInstance;
  /** Absent until it loads. */
  counts?: EventCounts;
}) {
  const going = counts?.going ?? event.registered;
  const left = spotsLeft({ ...event, registered: going });
  return (
    <section
      aria-label="Next event"
      className="relative isolate flex min-h-[325px] flex-col justify-end overflow-hidden rounded-card bg-night-800 lg:min-h-[360px]"
    >
      <Image
        src={event.images[0] || FALLBACK_EVENT_IMAGE}
        alt=""
        fill
        loading="eager"
        sizes="(max-width: 1023px) 100vw, 1072px"
        className="-z-10 object-cover"
      />
      <div className="photo-fade flex flex-col gap-4 px-[18px] pt-28 pb-[18px] lg:flex-row lg:items-end lg:gap-6 lg:px-7 lg:pt-36 lg:pb-[26px]">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-neon-yellow lg:text-[17px]">
            Next up: {eventWhen(event)}
          </p>
          <h2
            className={`font-display mt-1.5 leading-[1.1] font-black text-balance break-words ${titleSize(
              event.title,
              "text-[29px] lg:text-[44px]",
              "text-2xl lg:text-4xl",
              "text-xl lg:text-3xl",
            )}`}
          >
            {event.title}
          </h2>
          <p className="mt-2 text-haze-100 lg:text-[17px]">
            {turnout(
              { going, saved: counts?.saved, waiting: waitingFor(event, counts) },
              { signUp: signUpOf(event) },
            )}
            {left !== null && `, ${left} ${left === 1 ? "spot" : "spots"} left`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            tone="white"
            href={`/manage/${event.organizer}/events/${event.eventId}`}
            aria-label={`People going to ${event.title}`}
            className="max-lg:flex-1 max-lg:px-2!"
          >
            <UsersRound className="h-[18px] w-[18px]" aria-hidden="true" />
            People
          </Button>
          <Button
            tone="ghost"
            href={`/manage/${event.organizer}/events/${event.eventId}/edit`}
            aria-label={`Edit ${event.title}`}
            className="max-lg:flex-1 max-lg:px-2!"
          >
            <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
            Edit
          </Button>
          <InviteIconButton
            event={event}
            label="Share"
            className={buttonClasses("ghost", "md", "max-lg:flex-1 max-lg:px-2!")}
          />
        </div>
      </div>
    </section>
  );
}
