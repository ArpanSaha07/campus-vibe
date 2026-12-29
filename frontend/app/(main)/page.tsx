import { Suspense } from "react";
import HomeClubs from "@/app/components/home/HomeClubs";
import HomeEvents, { HomeEventsSkeleton } from "@/app/components/home/HomeEvents";
import PlannerBanner from "@/app/components/home/PlannerBanner";
import Page from "@/app/components/ui/Page";
import PageTitle from "@/app/components/ui/PageTitle";

export default function Home() {
  return (
    <Page>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-16">
        <PageTitle>Find your vibe</PageTitle>
        <Suspense fallback={<HomeEventsSkeleton />}>
          <HomeEvents />
        </Suspense>
        <PlannerBanner />
        <Suspense fallback={null}>
          <HomeClubs />
        </Suspense>
      </div>
    </Page>
  );
}
