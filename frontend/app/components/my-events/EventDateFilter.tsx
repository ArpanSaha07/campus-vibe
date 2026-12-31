"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { usePopover } from "@/app/hooks/usePopover";
import { campusToday, formatShortDay, isSameDay } from "@/app/lib/my-events";
import { buttonClasses } from "@/app/components/ui/Button";
import MonthCalendar from "@/app/components/ui/MonthCalendar";

// Pick a date: a month calendar that starts the list at a day, or, for past
// events, ends it there.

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
  const containerRef = usePopover(open, () => setOpen(false));
  const today = campusToday();

  function selectDay(day: Date) {
    onChange(day);
    setOpen(false);
  }

  // Today is where every tab starts, so it means nothing was picked.
  const picked = !isSameDay(value, today);
  const label = picked ? `${max ? "Until" : "From"} ${formatShortDay(value, today)}` : "Pick a date";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={buttonClasses("ghost", "sm", "lg:min-h-[46px] lg:px-5 lg:text-base")}
      >
        <CalendarDays className="h-5 w-5 flex-none" aria-hidden="true" />
        {/* A phone's title row has room for a picked date, not for the prompt. */}
        <span className={picked ? "" : "sr-only lg:not-sr-only"}>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Filter events by date"
          className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card bg-night-800 p-4 shadow-panel"
        >
          <MonthCalendar value={value} onSelect={selectDay} min={min} max={max} />
          {picked && (
            <button
              type="button"
              onClick={() => selectDay(today)}
              className={buttonClasses("ghost", "sm", "mt-3 w-full")}
            >
              Clear the date
            </button>
          )}
        </div>
      )}
    </div>
  );
}
