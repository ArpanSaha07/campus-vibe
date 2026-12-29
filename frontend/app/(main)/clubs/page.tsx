import type { Metadata } from "next";
import { connection } from "next/server";
import ClubDirectory from "@/app/components/clubs-page/ClubDirectory";
import ClubsHero from "@/app/components/clubs-page/ClubsHero";
import StartClubCard from "@/app/components/clubs-page/StartClubCard";
import NightMessage from "@/app/components/night/NightMessage";
import NightPage from "@/app/components/night/NightPage";
import { getAllClubs } from "@/app/lib/club";
import { groupClubs } from "@/app/lib/club-directory";
import { getClubCategories } from "@/app/lib/taxonomy";

export const metadata: Metadata = {
  title: "Clubs · CampusVibe",
  description: "Find your people. Follow the clubs you like and keep up with their events.",
};

export default async function ClubsPage() {
  // Renders at request time, never at build time.
  //
  // Without this the route is statically prerendered, which means getAllClubs()
  // runs during `next build` — and the build then needs a live backend. CI has
  // none, so the push failed with ECONNREFUSED on this page. A frontend build
  // should not depend on an API being up.
  //
  // `connection()` rather than `export const dynamic = 'force-dynamic'`: the
  // docs state force-dynamic is equivalent to `fetchCache = 'force-no-store'`,
  // which would strip the five-minute cache off every read in this tree and
  // undo the reason the caching was added. connection() only moves *when* the
  // render happens; the data cache still applies, so the backend is still
  // queried at most once per revalidate window rather than once per visitor.
  await connection();

  // Without the categories the clubs still show, in one list.
  const [clubs, categories] = await Promise.all([
    getAllClubs(),
    getClubCategories().catch(() => []),
  ]);

  return (
    <NightPage>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-20">
        <ClubsHero />
        {clubs.length > 0 ? (
          <ClubDirectory sections={groupClubs(clubs, categories)} />
        ) : (
          <div className="px-4 pt-8 lg:px-0">
            <NightMessage title="No clubs yet" body="Yours could be the first one here." />
          </div>
        )}
        <StartClubCard />
      </div>
    </NightPage>
  );
}
