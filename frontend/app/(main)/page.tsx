import { Suspense } from "react";
import HomeClubs from "@/app/components/home/HomeClubs";
import HomeEvents, { HomeEventsSkeleton } from "@/app/components/home/HomeEvents";
import PlannerBanner from "@/app/components/home/PlannerBanner";
import NightPage from "@/app/components/night/NightPage";

export default function Home() {
  return (
    <NightPage>
      <div className="mx-auto w-full max-w-[1440px] pb-10 lg:px-12 lg:pb-16">
        <h1 className="sr-only">Find your vibe</h1>
        <Suspense fallback={<HomeEventsSkeleton />}>
          <HomeEvents />
        </Suspense>
        <PlannerBanner />
        <Suspense fallback={null}>
          <HomeClubs />
        </Suspense>
      </div>
    </NightPage>
  );
}
