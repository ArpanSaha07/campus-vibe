import Link from "next/link";
import type { ReactNode } from "react";
import FollowButton from "@/app/components/club/FollowButton";
import InitialsTile from "@/app/components/ui/InitialsTile";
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
  wide = false,
  className = "",
}: {
  club: Pick<Club, "clubId" | "name" | "logo">;
  hue?: Hue;
  /** A manager's shortcut, desktop only: in the corner of a card, or beside Follow in a row. */
  action?: ReactNode;
  /** A row on desktop too, for a list two or three across. */
  wide?: boolean;
  className?: string;
}) {
  return (
    <article
      className={`relative flex items-center gap-3.5 rounded-row bg-night-800 p-3 text-white transition-colors hover:bg-night-700 lg:rounded-card ${
        wide ? "lg:gap-[18px] lg:p-[18px]" : "lg:flex-col lg:items-stretch lg:gap-4 lg:p-5"
      } ${className}`}
    >
      <InitialsTile
        name={club.name}
        image={club.logo}
        hue={hue}
        className={`h-[52px] w-[52px] text-[17px] ${
          wide ? "lg:h-[72px] lg:w-[72px] lg:text-[22px]" : "lg:h-16 lg:w-16 lg:text-xl"
        }`}
      />
      {!wide && action}
      <h3 className={`min-w-0 flex-1 text-[17px] leading-tight font-bold text-balance ${
          wide ? "lg:text-xl" : "lg:text-lg"
        }`}>
        <Link
          href={`/clubs/${club.clubId}`}
          className="after:absolute after:inset-0 after:content-['']"
        >
          {club.name}
        </Link>
      </h3>
      {wide && action}
      <FollowButton clubId={club.clubId} name={club.name} hue={hue} />
    </article>
  );
}
