"use client";

import EventDayField from "@/app/components/event-form/EventDayField";
import EventTimeSelect from "@/app/components/event-form/EventTimeSelect";
import FormField from "@/app/components/ui/FormField";

/** A day from a calendar and a time from a list, in Montreal time. */
export default function EventDateTimeField({
  id,
  label,
  optional = false,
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
  optional?: boolean;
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
  return (
    <FormField label={label} htmlFor={id} required={optional ? false : "star"} optional={optional} error={error}>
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
        <EventTimeSelect
          label={`${label}, time`}
          time={time}
          onChange={(picked) => onChange(day, picked)}
          invalid={Boolean(error)}
          disabled={disabled}
        />
      </div>
    </FormField>
  );
}
