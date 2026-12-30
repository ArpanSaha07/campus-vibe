import ClubTile from "@/app/components/club/ClubTile";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { getAllClubs } from "@/app/lib/club";
import { HUES } from "@/app/lib/hues";
import type { Club } from "@/app/types";

const COUNT = 4;

/** The most followed clubs in the same category. None when it has no category. */
export function similarClubs(clubs: Club[], to: Club): Club[] {
  if (!to.category) return [];
  return clubs
    .filter((club) => club.category === to.category && club.clubId !== to.clubId)
    .sort((a, b) => b.followers - a.followers || a.name.localeCompare(b.name))
    .slice(0, COUNT);
}

/** An extra: no such clubs, or a failed request, and the section is not there. */
export default async function MoreClubs({ club }: { club: Club }) {
  const clubs = similarClubs(await getAllClubs().catch(() => []), club);
  if (clubs.length === 0) return null;

  return (
    <section
      aria-labelledby="more-clubs-title"
      className="flex flex-col gap-3.5 px-4 pt-10 lg:gap-6 lg:px-0 lg:pt-[72px]"
    >
      <SectionTitle id="more-clubs-title" moreHref="/clubs" moreLabel="All clubs">
        More clubs like this
      </SectionTitle>
      <div className="grid gap-1.5 lg:grid-cols-4 lg:gap-5">
        {clubs.map((each, index) => (
          <ClubTile key={each.clubId} club={each} hue={HUES[(index + 2) % HUES.length]} />
        ))}
      </div>
    </section>
  );
}
