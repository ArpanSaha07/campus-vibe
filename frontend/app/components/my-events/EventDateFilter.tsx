"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import {
  WEEKDAY_INITIALS,
  addDays,
  buildMonthGrid,
  isSameDay,
  startOfDay,
} from "@/app/lib/my-events";
import { buttonClasses } from "@/app/components/ui/Button";

// The "Today ⌄" control: a month calendar that anchors the list at a date.

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default function EventDateFilter({
  value,
  onChange,
  min = null,
  max = null,
}: {
  value: Date;
  onChange: (date: Date) => void;
  /** Earliest selectable day, inclusive. null means unbounded. */
  min?: Date | null;
  /** Latest selectable day, inclusive. null means unbounded. */
  max?: Date | null;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfMonth(value));
  const containerRef = useRef<HTMLDivElement>(null);
  const today = new Date();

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

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(pointerEvent: MouseEvent) {
      if (!containerRef.current?.contains(pointerEvent.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  // Reopening lands on the selected month, not wherever you last paged to.
  function toggle() {
    if (!open) setMonth(startOfMonth(value));
    setOpen((wasOpen) => !wasOpen);
  }

  function shiftMonth(delta: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  function selectDay(day: Date) {
    onChange(startOfDay(day));
    setOpen(false);
  }

  // "Yesterday" earns its place as the day most often looked back at on Past.
  let label = value.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (isSameDay(value, today)) label = "Today";
  else if (isSameDay(value, addDays(today, -1))) label = "Yesterday";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={buttonClasses("ghost", "sm")}
      >
        {label}
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Filter events by date"
          className="absolute left-0 z-40 sm:right-0 sm:left-auto mt-2 w-80 rounded-card bg-night-800 p-4 shadow-panel"
        >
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
              const isSelected = isSameDay(day, value);
              const isToday = isSameDay(day, today);
              const isOutsideMonth = day.getMonth() !== month.getMonth();
              const disabled = !isSelectable(day);

              let dayClasses = "text-white hover:bg-night-600";
              if (isOutsideMonth) dayClasses = "text-haze-300 hover:bg-night-600";
              if (isToday && !isSelected) dayClasses = "bg-night-600 font-semibold text-white";
              if (isSelected) dayClasses = "bg-neon-yellow font-semibold text-night-900";
              // Last, so an out-of-range day never keeps a hover or today accent.
              if (disabled) dayClasses = "text-night-400 cursor-not-allowed";

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => selectDay(day)}
                  disabled={disabled}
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
        </div>
      )}
    </div>
  );
}
