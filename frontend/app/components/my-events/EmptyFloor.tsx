import { Sparkles } from "lucide-react";
import Button from "@/app/components/ui/Button";
import { LIT, type Hue } from "@/app/lib/hues";
import type { MyEventsTab } from "@/app/types";

const COPY: Record<MyEventsTab, { title: string; body: string }> = {
  going: {
    title: "Your dance floor is empty",
    body: "Save your spot at an event and it shows up here.",
  },
  saved: {
    title: "Nothing saved yet",
    body: "Tap the heart on an event and it shows up here.",
  },
  past: {
    title: "No past events yet",
    body: "Once an event you saved is over, it moves here.",
  },
};

// Three rows of three on a phone, two of nine from lg up.
const PHONE: Record<number, Hue> = { 3: "yellow", 7: "pink" };
const DESKTOP: Record<number, Hue> = { 4: "yellow", 10: "pink", 13: "cyan" };

function Floor({ count, lit, className }: { count: number; lit: Record<number, Hue>; className: string }) {
  return (
    <div aria-hidden="true" className={className}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`rounded-control ${lit[i] ? LIT[lit[i]] : "bg-night-800"}`} />
      ))}
    </div>
  );
}

/** My events with nothing in the open tab: a dance floor waiting for people. */
export default function EmptyFloor({ tab }: { tab: MyEventsTab }) {
  const { title, body } = COPY[tab];
  return (
    <div className="flex flex-col items-center text-center">
      <Floor
        count={9}
        lit={PHONE}
        className="grid w-full auto-rows-[72px] grid-cols-3 gap-1.5 lg:hidden"
      />
      <Floor
        count={18}
        lit={DESKTOP}
        className="hidden w-full auto-rows-[108px] grid-cols-9 gap-1.5 lg:grid"
      />
      <h2 className="font-display mt-5 text-2xl leading-[1.15] font-bold text-balance lg:mt-7 lg:text-[40px]">
        {title}
      </h2>
      <p className="mt-3 text-[17px] text-haze-200 lg:text-xl">{body}</p>
      <div className="mt-6 flex w-full flex-col gap-2 lg:w-auto lg:flex-row">
        <Button href="/events">See what&apos;s on</Button>
        <Button href="/planner" tone="ghost">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          Plan with AI
        </Button>
      </div>
    </div>
  );
}
