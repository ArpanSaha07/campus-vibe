import ClubManageLink from "@/app/components/club/ClubManageLink";
import ClubTile from "@/app/components/club/ClubTile";
import type { Club } from "@/app/types";

/** Any plain list of clubs: rows on a phone, four cards across from lg up. */
export default function ClubGrid({ clubs }: { clubs: Club[] }) {
  return (
    <div className="grid gap-2 lg:grid-cols-4 lg:gap-5">
      {clubs.map((club) => (
        <ClubTile
          key={club.clubId}
          club={club}
          action={<ClubManageLink clubId={club.clubId} name={club.name} />}
        />
      ))}
    </div>
  );
}
