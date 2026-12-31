import ClubManageLink from "@/app/components/club/ClubManageLink";
import ClubTile from "@/app/components/club/ClubTile";
import type { Club } from "@/app/types";

const COLUMNS = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-2 xl:grid-cols-3" };

/** A plain list of clubs as rows: one across on a phone, two or three from lg up. */
export default function ClubGrid({
  clubs,
  columns = 2,
}: {
  clubs: Club[];
  columns?: keyof typeof COLUMNS;
}) {
  return (
    <div className={`grid gap-1.5 lg:gap-2 ${COLUMNS[columns]}`}>
      {clubs.map((club) => (
        <ClubTile
          key={club.clubId}
          club={club}
          wide
          action={<ClubManageLink clubId={club.clubId} name={club.name} inline />}
        />
      ))}
    </div>
  );
}
