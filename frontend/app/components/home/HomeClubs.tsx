import { connection } from "next/server";
import ClubTile from "@/app/components/club/ClubTile";
import SectionTitle from "@/app/components/night/SectionTitle";
import { getAllClubs } from "@/app/lib/club";
import { HUES } from "@/app/lib/hues";
import type { Club } from "@/app/types";

const COUNT = 4;

/**
 * Four clubs, desktop only: the ones an admin promoted, then the most followed.
 * Renders nothing when there are none or they cannot be loaded.
 */
export default async function HomeClubs() {
  await connection();

  let clubs: Club[];
  try {
    clubs = [...(await getAllClubs())]
      .sort((a, b) => Number(b.featured) - Number(a.featured) || b.followers - a.followers)
      .slice(0, COUNT);
  } catch (error) {
    console.error("Clubs could not be loaded:", error);
    return null;
  }
  if (clubs.length === 0) return null;

  return (
    <section aria-labelledby="clubs-title" className="hidden flex-col gap-7 pt-20 lg:flex">
      <SectionTitle id="clubs-title" moreHref="/clubs" moreLabel="All clubs">
        Clubs worth following
      </SectionTitle>
      <div className="grid grid-cols-4 gap-5">
        {clubs.map((club, index) => (
          <ClubTile key={club.clubId} club={club} hue={HUES[(index + 2) % HUES.length]} />
        ))}
      </div>
    </section>
  );
}
