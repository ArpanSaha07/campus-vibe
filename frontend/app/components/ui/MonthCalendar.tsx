"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  WEEKDAY_INITIALS,
  buildMonthGrid,
  campusToday,
  isSameDay,
  startOfDay,
} from "@/app/lib/my-events";

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/** A month to pick a day from, or several with `chosen`. It opens on the chosen day's month, or the first there is to pick from. */
export default function MonthCalendar({
  value,
  opensOn = value,
  chosen = [],
  locked = [],
  onSelect,
  min = null,
  max = null,
  today = campusToday(),
}: {
  value: Date | null;
  /** The day whose month shows first, when it is not the chosen one. */
  opensOn?: Date | null;
  /** More chosen days, for picking several. The caller adds and removes them. */
  chosen?: Date[];
  /** Days that are taken and cannot be picked. */
  locked?: Date[];
  onSelect: (day: Date) => void;
  /** Earliest selectable day, inclusive. null means unbounded. */
  min?: Date | null;
  /** Latest selectable day, inclusive. null means unbounded. */
  max?: Date | null;
  today?: Date;
}) {
  const [month, setMonth] = useState(() => startOfMonth(opensOn ?? (min && min > today ? min : today)));

  function isSelectable(day: Date): boolean {
    const time = startOfDay(day).getTime();
    if (min && time < startOfDay(min).getTime()) return false;
    if (max && time > startOfDay(max).getTime()) return false;
    return true;
  }

  // Paging into a month with nothing selectable in it is a dead end, so the
  // arrow that would go there is disabled rather than left to be discovered.
  const lastDayOfPreviousMonth = new Date(month.getFullYear(), month.getMonth(), 0);
  const firstDayOfNextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const canGoBack = isSelectable(lastDayOfPreviousMonth);
  const canGoForward = isSelectable(firstDayOfNextMonth);

  function shiftMonth(delta: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          disabled={!canGoBack}
          aria-label="Previous month"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-white transition-colors hover:bg-night-600 disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-lg font-bold text-white">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </p>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          disabled={!canGoForward}
          aria-label="Next month"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control text-white transition-colors hover:bg-night-600 disabled:pointer-events-none disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1">
        {WEEKDAY_INITIALS.map((weekday) => (
          <div key={weekday} className="text-sm font-semibold py-1 text-center text-haze-200">
            {weekday}
          </div>
        ))}

        {buildMonthGrid(month).map((day) => {
          const isLocked = locked.some((other) => isSameDay(day, other));
          const isSelected =
            !isLocked &&
            ((value !== null && isSameDay(day, value)) || chosen.some((other) => isSameDay(day, other)));
          const isToday = isSameDay(day, today);
          const isOutsideMonth = day.getMonth() !== month.getMonth();
          const disabled = isLocked || !isSelectable(day);

          let dayClasses = "text-white hover:bg-night-600";
          if (isOutsideMonth) dayClasses = "text-haze-300 hover:bg-night-600";
          if (isToday && !isSelected) dayClasses = "bg-night-600 font-semibold text-white";
          if (isSelected) dayClasses = "bg-neon-yellow font-semibold text-night-900";
          // Last, so an out-of-range day never keeps a hover or today accent.
          if (disabled) dayClasses = "text-night-400 cursor-not-allowed";
          if (isLocked) dayClasses = "bg-neon-yellow/25 font-semibold text-neon-yellow cursor-not-allowed";

          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => onSelect(startOfDay(day))}
              disabled={disabled}
              // Only when it is: an unpressed button here would get a button's background.
              aria-pressed={isSelected || undefined}
              aria-current={isToday ? "date" : undefined}
              aria-label={day.toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
              className={`mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-control text-sm transition-colors ${dayClasses}`}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
    </>
  );
}
