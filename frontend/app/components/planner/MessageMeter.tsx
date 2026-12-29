import { HUES, LIT } from "@/app/lib/hues";
import type { PlannerUsage } from "@/app/types";

/** The day's messages as a strip of floor tiles that go dark as they are spent. */
export default function MessageMeter({ usage }: { usage: PlannerUsage }) {
  const { limit } = usage;
  const left = Math.max(0, limit - usage.used);
  return (
    <>
      <p className="font-semibold">
        {left} of {limit} messages left today
      </p>
      <div
        role="meter"
        aria-label="Messages left today"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={left}
        className="flex gap-1"
      >
        {Array.from({ length: limit }, (_, index) => (
          <span
            key={index}
            className={`h-3.5 flex-1 rounded-[3px] ${index < left ? LIT[HUES[index % HUES.length]] : "bg-night-600"}`}
          />
        ))}
      </div>
    </>
  );
}
