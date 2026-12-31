"use client";

import EventDayField from "@/app/components/event-form/EventDayField";
import FormField, { selectClasses } from "@/app/components/ui/FormField";
import { formatEventClock, fromEventInputValue } from "@/app/lib/event-zone";

const pad = (n: number) => String(n).padStart(2, "0");

/** Every quarter of an hour, `00:00` to `23:45`. */
const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`);

// Any day without a clock change does: only the clock is printed.
const clockLabel = (time: string) => formatEventClock(fromEventInputValue(`2027-01-15T${time}`)!);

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
  // An event saved at 7:10 keeps its time.
  const times = !time || TIMES.includes(time) ? TIMES : [...TIMES, time].sort();

  return (
    <FormField label={label} htmlFor={id} required="star" error={error}>
      <div className="relative grid grid-cols-[1.35fr_1fr] gap-2">
        <EventDayField
          id={id}
          label={`${label}, day`}
          day={day}
          onChange={(picked) => onChange(picked, time)}
          min={min}
          max={max}
          invalid={Boolean(error)}
          disabled={disabled}
        />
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
      </div>
    </FormField>
  );
}
