"use client";

import { Mountain, Music, PartyPopper, Pizza } from "lucide-react";
import { useHomeFilter } from "@/app/components/home/HomeFilter";
import type { FilterKey } from "@/app/lib/event-filters";
import { LIT, type Hue } from "@/app/lib/hues";

const TILES: { key: FilterKey; title: string; sub: string; hue: Hue; Icon: typeof Music }[] = [
  { key: "go-out", title: "Go out", sub: "Parties, shows", hue: "pink", Icon: Music },
  { key: "free-food", title: "Eat free", sub: "Food on the table", hue: "yellow", Icon: Pizza },
  {
    key: "meet-people",
    title: "Meet people",
    sub: "Mixers, socials",
    hue: "lavender",
    Icon: PartyPopper,
  },
  { key: "outdoors", title: "Get outside", sub: "Snow, trails", hue: "cyan", Icon: Mountain },
];

/** The phone's first screen: four moods, each one tap to a filtered list below. */
export default function IntentTiles() {
  const { filter: selected, setFilter } = useHomeFilter();
  const picking = TILES.some((tile) => tile.key === selected);
  return (
    <div
      role="group"
      aria-label="What are you up for?"
      className="grid auto-rows-[116px] grid-cols-2 gap-[5px] px-[5px] pt-3 lg:hidden"
    >
      {TILES.map(({ key, title, sub, hue, Icon }) => {
        const on = key === selected;
        return (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(on ? "featured" : key)}
            aria-pressed={on}
            className={`flex cursor-pointer flex-col items-start justify-center gap-0.5 rounded-control px-[18px] text-left text-night-900 transition-[filter] ${LIT[hue]} ${
              picking && !on ? "brightness-[0.55]" : ""
            }`}
          >
            <Icon className="mb-1.5 h-[30px] w-[30px]" strokeWidth={2.4} aria-hidden="true" />
            <span className="font-display text-[19px] leading-tight font-bold">{title}</span>
            <span className="text-sm font-medium">{sub}</span>
          </button>
        );
      })}
    </div>
  );
}
