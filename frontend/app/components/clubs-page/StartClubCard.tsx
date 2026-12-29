import { Plus } from "lucide-react";
import NightButton from "@/app/components/night/NightButton";

export default function StartClubCard() {
  return (
    <section
      aria-labelledby="start-club-title"
      className="lit-yellow mx-4 mt-12 flex items-center justify-between gap-10 rounded-[18px] p-5 text-night-900 lg:mx-0 lg:mt-20 lg:rounded-3xl lg:px-12 lg:py-[52px]"
    >
      <div className="flex w-full flex-col gap-3 lg:max-w-[600px] lg:items-start lg:gap-4">
        <h2
          id="start-club-title"
          className="font-neon text-[28px] leading-[1.08] font-black text-balance lg:text-[44px]"
        >
          Don&apos;t see your club?
        </h2>
        <p className="text-[17px] leading-relaxed lg:text-[19px]">
          Start its page and tell us a little about it. We review every request, and once yours is
          approved you run the page.
        </p>
        <NightButton href="/create-club" tone="midnight" size="lg" className="mt-1 lg:mt-4">
          Start a club page
        </NightButton>
      </div>
      <div
        aria-hidden="true"
        className="mr-3 hidden w-[300px] flex-none rotate-4 flex-col gap-4 rounded-[18px] border-3 border-dashed border-night-900 p-5 lg:flex"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-[10px] bg-night-900 text-neon-yellow">
          <Plus className="h-7 w-7" strokeWidth={2.4} />
        </span>
        <span className="text-lg font-bold">Your club here</span>
        <span className="h-11 rounded-[10px] border-3 border-dashed border-night-900" />
      </div>
    </section>
  );
}
