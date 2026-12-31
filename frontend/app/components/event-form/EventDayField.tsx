"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { inputClasses } from "@/app/components/ui/FormField";
import MonthCalendar from "@/app/components/ui/MonthCalendar";
import { usePopover } from "@/app/hooks/usePopover";
import { dayFromKey, dayKey } from "@/app/lib/agenda";
import { formatEventDay, fromEventInputValue } from "@/app/lib/event-zone";

const dayLabel = (day: string) => formatEventDay(fromEventInputValue(`${day}T12:00`)!);

/** A day from a calendar. Its label and its error are drawn by the field around it. */
export default function EventDayField({
  id,
  label,
  day,
  onChange,
  min = null,
  max = null,
  invalid,
  disabled,
}: {
  id: string;
  /** For screen readers. */
  label: string;
  /** `2027-01-15`, or empty. */
  day: string;
  onChange: (day: string) => void;
  min?: Date | null;
  max?: Date | null;
  invalid: boolean;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = usePopover(open, () => setOpen(false));

  return (
    // Not positioned itself: the calendar is as wide as the field allows.
    <div ref={containerRef} className="contents">
      <button
        id={id}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`${label}${day ? `: ${dayLabel(day)}` : ""}`}
        aria-describedby={invalid ? `${id}-error` : undefined}
        data-form-error={invalid ? true : undefined}
        disabled={disabled}
        className={`${inputClasses} flex cursor-pointer items-center justify-between gap-2 text-left whitespace-nowrap`}
      >
        {day ? dayLabel(day) : <span className="text-haze-300">Day</span>}
        <ChevronDown className="h-4 w-4 flex-none text-haze-200" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute top-full left-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card bg-night-800 p-4 shadow-panel"
        >
          <MonthCalendar
            value={dayFromKey(day) ?? null}
            onSelect={(picked) => {
              onChange(dayKey(picked));
              setOpen(false);
              document.getElementById(id)?.focus();
            }}
            min={min}
            max={max}
          />
        </div>
      )}
    </div>
  );
}
