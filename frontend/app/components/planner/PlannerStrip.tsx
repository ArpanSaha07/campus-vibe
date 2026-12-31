import Button from "@/app/components/ui/Button";
import DiscoBall from "@/app/components/ui/DiscoBall";

/** The short way into the planner, for the end of a page that may not have helped. */
export default function PlannerStrip() {
  return (
    <section
      aria-labelledby="planner-strip"
      className="flex flex-wrap items-center gap-3.5 rounded-card bg-neon-lavender p-[18px] text-night-900 lg:gap-8 lg:rounded-3xl lg:px-10 lg:py-[30px]"
    >
      <DiscoBall className="h-16 w-16 flex-none lg:h-[108px] lg:w-[108px]" />
      <div className="min-w-0 flex-1">
        <h2
          id="planner-strip"
          className="font-display text-lg leading-tight font-bold lg:text-[28px]"
        >
          Not sure what to do?
        </h2>
        <p className="mt-1.5 text-base lg:text-lg">
          Tell the planner when you&apos;re free and it picks for you.
        </p>
      </div>
      <Button href="/planner" tone="midnight" className="max-lg:w-full">
        Plan with AI
      </Button>
    </section>
  );
}
