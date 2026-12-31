"use client";

import EventDayField from "@/app/components/event-form/EventDayField";
import FormField, { selectClasses } from "@/app/components/ui/FormField";
import { dayFromKey } from "@/app/lib/agenda";
import {
  REPEAT_LABELS,
  latestRepeatDay,
  repeatDays,
  repeatLabel,
  repeatSummary,
} from "@/app/lib/event-repeat";
import type { Repeat } from "@/app/types";

/** Whether the event comes back, how often, and until when. */
export default function RepeatField({
  firstDay,
  repeats,
  until,
  onChange,
  error,
  disabled,
}: {
  firstDay: string;
  repeats: Repeat | "";
  until: string;
  onChange: (change: { repeats?: Repeat | ""; repeatUntil?: string }) => void;
  error?: string;
  disabled: boolean;
}) {
  const days = repeats ? repeatDays(repeats, firstDay, until) : [];
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <FormField label="Repeats" htmlFor="repeats">
        <select
          id="repeats"
          value={repeats}
          onChange={(e) =>
            onChange(e.target.value ? { repeats: e.target.value as Repeat } : { repeats: "", repeatUntil: "" })
          }
          disabled={disabled}
          className={selectClasses}
        >
          <option value="">Does not repeat</option>
          {(Object.keys(REPEAT_LABELS) as Repeat[]).map((repeat) => (
            <option key={repeat} value={repeat}>
              {repeatLabel(repeat, firstDay)}
            </option>
          ))}
        </select>
      </FormField>
      {repeats && (
        <FormField
          label="Last date"
          htmlFor="repeatUntil"
          required="star"
          error={error}
          hint={days.length > 1 ? repeatSummary(days) : "Up to a year after the first one."}
        >
          <div className="relative">
            <EventDayField
              id="repeatUntil"
              label="Last date"
              day={until}
              onChange={(repeatUntil) => onChange({ repeatUntil })}
              min={dayFromKey(firstDay)}
              max={firstDay ? dayFromKey(latestRepeatDay(firstDay)) : null}
              invalid={Boolean(error)}
              disabled={disabled}
            />
          </div>
        </FormField>
      )}
    </div>
  );
}
