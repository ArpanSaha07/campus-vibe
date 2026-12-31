"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import MonthCalendar from "@/app/components/ui/MonthCalendar";
import { usePopover } from "@/app/hooks/usePopover";
import { dayKey, tileDays } from "@/app/lib/agenda";
import { hueAt, LIT } from "@/app/lib/hues";
import { formatShortDay, isSameDay } from "@/app/lib/my-events";

const tile =
  "flex h-[84px] w-[62px] flex-none flex-col items-center justify-between rounded-xl py-2.5 transition-colors lg:h-[124px] lg:w-auto lg:p-3.5";

/**
 * The next ten days as a lit floor, and a calendar for any day after them. A
 * tile is lit while its day has events; choosing one day dims the others.
 */
export default function DayTiles({
  today,
  chosen,
  onChoose,
  countOn,
  hasEventsOn,
}: {
  today: Date;
  chosen: Date | null;
  onChoose: (day: Date | null) => void;
  /** Events of the chosen kind on a day. */
  countOn: (key: string) => number;
  /** Whether the day has events of any kind. */
  hasEventsOn: (key: string) => boolean;
}) {
  const [picking, setPicking] = useState(false);
  const pickerRef = usePopover(picking, () => setPicking(false));
  const days = tileDays(today);
  const chosenLater = chosen !== null && !days.some((day) => isSameDay(day, chosen));

  return (
    <div className="relative" ref={pickerRef}>
      <div
        role="group"
        aria-label="Day"
        className="scrollbar-none -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 lg:mx-0 lg:grid lg:grid-cols-11 lg:px-0"
      >
        {days.map((day, index) => {
          const key = dayKey(day);
          const count = countOn(key);
          const on = chosen !== null && isSameDay(day, chosen);
          const lit = on || (count > 0 && chosen === null);
          const weekday =
            index === 0 ? "Today" : day.toLocaleDateString("en-US", { weekday: "short" });
          const words =
            count > 0 ? `${count} ${count === 1 ? "event" : "events"}` : hasEventsOn(key) ? "None" : "Nothing yet";
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChoose(on ? null : day)}
              disabled={count === 0 && !on}
              aria-pressed={on}
              aria-label={`${weekday} ${formatShortDay(day, today)}, ${words}`}
              className={`${tile} lg:items-start lg:text-left enabled:cursor-pointer ${
                lit
                  ? `${LIT[hueAt(index)]} text-night-900`
                  : count > 0
                    ? "bg-night-700 text-white hover:bg-night-600"
                    : "bg-night-800/60 text-haze-300"
              }`}
            >
              <span className="text-sm font-semibold lg:text-base">{weekday}</span>
              <span className="font-display text-[21px] leading-none font-black lg:text-[clamp(24px,2.4vw,34px)]">
                {day.getDate()}
              </span>
              <span className="hidden text-sm leading-tight font-medium lg:block">{words}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-expanded={picking}
          aria-haspopup="dialog"
          aria-label={chosenLater ? `${formatShortDay(chosen, today)}, pick another date` : "Pick a date"}
          className={`${tile} cursor-pointer justify-center gap-2.5 font-semibold ${
            chosenLater
              ? "bg-neon-yellow text-night-900 hover:bg-neon-yellow-bright"
              : "border-2 border-dashed border-night-400 text-white hover:bg-night-700"
          }`}
        >
          <CalendarDays className="h-6 w-6 flex-none" aria-hidden="true" />
          <span
            className={`text-center text-sm leading-tight ${chosenLater ? "" : "hidden lg:block"}`}
          >
            {chosenLater ? formatShortDay(chosen, today) : "Pick a date"}
          </span>
        </button>
      </div>
      {picking && (
        <div
          role="dialog"
          aria-label="Pick a date"
          className="absolute right-0 z-30 mt-2 w-80 max-w-full rounded-card bg-night-800 p-4 shadow-panel"
        >
          <MonthCalendar
            value={chosen}
            min={today}
            today={today}
            onSelect={(day) => {
              onChoose(day);
              setPicking(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
