import { LIT, type Hue } from "@/app/lib/hues";

const FLOOR: (Hue | null)[] = [
  "lavender", null, "pink", null, "yellow",
  null, "cyan", null, null, "lavender",
  null, null, "yellow", null, "pink",
  null, "lavender", null, null, null,
];

/** A dance floor with a few lit tiles, where a photo would be. Fills its parent. */
export default function FloorTiles() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-x-2 top-2 bottom-0 grid grid-cols-5 grid-rows-4 gap-1.5"
    >
      {FLOOR.map((hue, index) => (
        <span key={index} className={`rounded-lg ${hue ? LIT[hue] : "bg-night-700"}`} />
      ))}
    </div>
  );
}
