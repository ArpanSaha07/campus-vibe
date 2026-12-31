import { Suspense } from "react";
import HomeClubs from "@/app/components/home/HomeClubs";
import HomeEvents, { HomeEventsSkeleton } from "@/app/components/home/HomeEvents";
import { HomeFilterProvider } from "@/app/components/home/HomeFilter";
import IntentTiles from "@/app/components/home/IntentTiles";
import PlannerBanner from "@/app/components/home/PlannerBanner";
import Page from "@/app/components/ui/Page";

export default function Home() {
  return (
    <Page>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-16">
        {/* For screen readers and search engines. The design has no title here. */}
        <h1 className="sr-only">What&apos;s your vibe?</h1>
        <HomeFilterProvider>
          {/* Outside the Suspense: the tiles need no events to be shown. */}
          <IntentTiles />
          <Suspense fallback={<HomeEventsSkeleton />}>
            <HomeEvents />
          </Suspense>
        </HomeFilterProvider>
        <PlannerBanner />
        <Suspense fallback={null}>
          <HomeClubs />
        </Suspense>
      </div>
    </Page>
  );
}
