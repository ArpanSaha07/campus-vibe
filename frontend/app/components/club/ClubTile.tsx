import Link from "next/link";
import type { ReactNode } from "react";
import FollowButton from "@/app/components/club/FollowButton";
import InitialsTile from "@/app/components/night/InitialsTile";
import { hueFor, type Hue } from "@/app/lib/hues";
import type { Club } from "@/app/types";

/**
 * A club to follow: a row on a phone, a card from lg up. The name's link covers
 * the whole of it; Follow sits above that link.
 */
export default function ClubTile({
  club,
  hue = hueFor(club.name),
  action,
  className = "",
}: {
  club: Pick<Club, "clubId" | "name" | "logo">;
  hue?: Hue;
  /** In the top corner of the card, desktop only: a manager's shortcut. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`relative flex items-center gap-3.5 rounded-[14px] bg-night-800 p-3 text-white transition-colors hover:bg-night-700 lg:flex-col lg:items-stretch lg:gap-4 lg:rounded-[18px] lg:p-5 ${className}`}
    >
      <InitialsTile
        name={club.name}
        image={club.logo}
        hue={hue}
        className="h-[52px] w-[52px] text-[17px] lg:h-16 lg:w-16 lg:text-xl"
      />
      {action}
      <h3 className="min-w-0 flex-1 text-[17px] leading-tight font-bold text-balance lg:text-lg">
        <Link
          href={`/clubs/${club.clubId}`}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {club.name}
        </Link>
      </h3>
      <FollowButton clubId={club.clubId} name={club.name} hue={hue} />
    </article>
  );
}
