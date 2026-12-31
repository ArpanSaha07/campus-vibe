"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { usePopover } from "@/app/hooks/usePopover";
import FormField, { inputClasses, selectClasses } from "@/app/components/ui/FormField";
import MonthCalendar from "@/app/components/ui/MonthCalendar";
import { dayFromKey, dayKey } from "@/app/lib/agenda";
import { formatEventClock, formatEventDay, fromEventInputValue } from "@/app/lib/event-zone";

const pad = (n: number) => String(n).padStart(2, "0");

/** Every quarter of an hour, `00:00` to `23:45`. */
const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`);

// Any day without a clock change does: only the clock is printed.
const clockLabel = (time: string) => formatEventClock(fromEventInputValue(`2027-01-15T${time}`)!);
const dayLabel = (day: string) => formatEventDay(fromEventInputValue(`${day}T12:00`)!);

/** A day from a calendar and a time from a list, in Montreal time. */
export default function EventDateTimeField({
  id,
  label,
  day,
  time,
  onChange,
  min = null,
  max = null,
  error,
  disabled,
}: {
  id: string;
  label: string;
  /** `2027-01-15`, or empty. */
  day: string;
  /** `22:00`, or empty. */
  time: string;
  onChange: (day: string, time: string) => void;
  min?: Date | null;
  max?: Date | null;
  error?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = usePopover(open, () => setOpen(false));
  // An event saved at 7:10 keeps its time.
  const times = !time || TIMES.includes(time) ? TIMES : [...TIMES, time].sort();

  return (
    <FormField label={label} htmlFor={id} required="star" error={error}>
      <div ref={containerRef} className="relative grid grid-cols-[1.35fr_1fr] gap-2">
        <button
          id={id}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={`${label}, day${day ? `: ${dayLabel(day)}` : ""}`}
          aria-describedby={error ? `${id}-error` : undefined}
          data-form-error={error ? true : undefined}
          disabled={disabled}
          className={`${inputClasses} flex cursor-pointer items-center justify-between gap-2 text-left whitespace-nowrap`}
        >
          {day ? dayLabel(day) : <span className="text-haze-300">Day</span>}
          <ChevronDown className="h-4 w-4 flex-none text-haze-200" aria-hidden="true" />
        </button>
        <select
          value={time}
          onChange={(event) => onChange(day, event.target.value)}
          aria-label={`${label}, time`}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          className={selectClasses}
        >
          <option value="" disabled>
            Time
          </option>
          {times.map((value) => (
            <option key={value} value={value}>
              {clockLabel(value)}
            </option>
          ))}
        </select>

        {open && (
          <div
            role="dialog"
            aria-label={`${label}, day`}
            className="absolute top-full left-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-card bg-night-800 p-4 shadow-panel"
          >
            <MonthCalendar
              value={dayFromKey(day) ?? null}
              onSelect={(picked) => {
                onChange(dayKey(picked), time);
                setOpen(false);
                document.getElementById(id)?.focus();
              }}
              min={min}
              max={max}
            />
          </div>
        )}
      </div>
    </FormField>
  );
}
