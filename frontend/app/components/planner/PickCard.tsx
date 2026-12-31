"use client";

import { eventPath } from "@/app/lib/event-path";

import Image from "next/image";
import Link from "next/link";
import FollowButton from "@/app/components/club/FollowButton";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { buttonClasses } from "@/app/components/ui/Button";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import { FALLBACK_EVENT_IMAGE } from "@/app/lib/adapters";
import { eventWhen, placeOf } from "@/app/lib/event-text";
import type { EventInstance, PlannerPick } from "@/app/types";

/** Rests in the pick's colour; once saved it goes quiet, so what is left stands out. */
function SaveButton({ event, tone }: { event: EventInstance; tone: "yellow" | "pink" }) {
  const { on, toggle, error, clearError } = useEventFlag(event, "saved");
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        aria-label={`Save ${event.title}`}
        className={buttonClasses(on ? "ghost" : tone, "sm", "relative z-10 flex-none")}
      >
        {on ? "Saved" : "Save"}
      </button>
      <Toast message={error} onDismiss={clearError} />
    </>
  );
}

const stretched = "after:absolute after:inset-0 after:content-['']";

/** One thing the planner picked, with why. A row on a phone, a photo card on desktop. */
export default function PickCard({ pick, index }: { pick: PlannerPick; index: number }) {
  if (pick.kind === "club") {
    const { club } = pick;
    return (
      <article className="relative flex items-center gap-3.5 rounded-card bg-night-800 p-3 lg:gap-4 lg:p-5">
        <InitialsTile name={club.name} image={club.logo} className="h-16 w-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-bold">
            <Link href={`/clubs/${club.clubId}`} className={stretched}>
              {club.name}
            </Link>
          </h3>
          <p className="mt-0.5 text-base text-haze-200">{pick.reason}</p>
        </div>
        <FollowButton clubId={club.clubId} name={club.name} />
      </article>
    );
  }

  const { event } = pick;
  const { place } = placeOf(event);
  return (
    <article className="relative isolate flex items-center gap-3 overflow-hidden rounded-card bg-night-800 p-3 lg:flex-col lg:items-stretch lg:gap-0 lg:p-0">
      <div className="relative h-[76px] w-[76px] flex-none overflow-hidden rounded-xl lg:h-[216px] lg:w-full lg:rounded-none">
        <Image
          src={event.images[0] || FALLBACK_EVENT_IMAGE}
          alt=""
          fill
          sizes="(max-width: 1023px) 76px, 392px"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="photo-fade absolute inset-x-0 bottom-0 hidden h-3/4 lg:block"
        />
      </div>
      <div className="min-w-0 flex-1 lg:absolute lg:inset-x-5 lg:top-[104px] lg:flex lg:h-24 lg:flex-none lg:flex-col lg:justify-end">
        <p
          className={`text-base font-semibold ${index % 2 === 0 ? "text-neon-yellow" : "text-neon-pink"} lg:text-neon-yellow`}
        >
          {eventWhen(event)}
          {event.price && <span className="lg:hidden">, {event.price}</span>}
        </p>
        <h3 className="font-display text-[17px] leading-tight font-bold lg:text-2xl lg:font-black">
          <Link href={eventPath(event)} className={stretched}>
            <span className="line-clamp-2">{event.title}</span>
          </Link>
        </h3>
        <p className="truncate text-sm text-haze-200 lg:text-[17px] lg:text-white">
          {place}
          {event.price && <span className="hidden lg:inline">, {event.price}</span>}
        </p>
        <p className="mt-1 text-sm text-haze-100 lg:hidden">{pick.reason}</p>
      </div>
      <div className="flex flex-none items-center justify-between gap-4 lg:flex-1 lg:py-3.5 lg:pr-3.5 lg:pl-5">
        <p className="hidden text-[17px] leading-snug text-haze-100 lg:block">{pick.reason}</p>
        <SaveButton event={event} tone={index % 2 === 0 ? "yellow" : "pink"} />
      </div>
    </article>
  );
}
