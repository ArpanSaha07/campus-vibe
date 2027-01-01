"use client";

import CustomDates from "@/app/components/event-form/CustomDates";
import EventDayField from "@/app/components/event-form/EventDayField";
import FormField, { selectClasses } from "@/app/components/ui/FormField";
import { dayFromKey, dayKey } from "@/app/lib/agenda";
import type { EventFormErrors, EventFormValues } from "@/app/lib/event-form";
import {
  REPEAT_LABELS,
  atUsualTime,
  latestRepeatDay,
  repeatDays,
  repeatLabel,
  repeatSummary,
} from "@/app/lib/event-repeat";
import { campusToday } from "@/app/lib/my-events";
import type { ApiEvent, Repeat } from "@/app/types";

/** Whether the event comes back, how often, and until when, or on which dates. */
export default function RepeatField({
  values,
  event,
  upDays,
  onChange,
  errors,
  disabled,
}: {
  values: EventFormValues;
  /** The event being edited. One that repeats keeps its dates, and can get more. */
  event?: ApiEvent;
  /** The other days that event is up on. */
  upDays: string[];
  onChange: (change: Partial<EventFormValues>) => void;
  errors: EventFormErrors;
  disabled: boolean;
}) {
  const { startDay, repeats, repeatUntil } = values;
  const up = event?.seriesId ? event.repeats : null;
  const days = repeats ? repeatDays(repeats, startDay, repeatUntil) : [];
  const choices = up
    ? [...new Set<Repeat>([up, "CUSTOM"])]
    : (Object.keys(REPEAT_LABELS) as Repeat[]);
  // A date can be added before the one being edited, not before a new event's first.
  const min = event ? campusToday() : (dayFromKey(startDay) ?? campusToday());

  function choose(next: Repeat | "") {
    if (next !== "CUSTOM") {
      onChange(next ? { repeats: next } : { repeats: "", repeatUntil: "", customDates: [] });
      return;
    }
    // A weekly event becomes its dates, so that the weeks off can be taken out.
    const more = days.slice(1).filter((day) => day >= dayKey(min));
    onChange({ repeats: next, ...(more.length > 0 ? { customDates: atUsualTime(more) } : null) });
  }

  return (
    <>
      <div className="grid gap-5 xl:grid-cols-2">
        <FormField
          label="Repeats"
          htmlFor="repeats"
          hint={
            !repeats || repeats === "CUSTOM"
              ? undefined
              : up
                ? "To add more dates, choose Custom."
                : "To skip some dates, like a midterm week, choose Custom after the last date."
          }
        >
          <select
            id="repeats"
            value={repeats}
            onChange={(e) => choose(e.target.value as Repeat | "")}
            disabled={disabled}
            className={selectClasses}
          >
            {!up && <option value="">Does not repeat</option>}
            {choices.map((repeat) => (
              <option key={repeat} value={repeat}>
                {repeatLabel(repeat, startDay)}
              </option>
            ))}
          </select>
        </FormField>
        {repeats && repeats !== "CUSTOM" && !up && (
          <FormField
            label="Last date"
            htmlFor="repeatUntil"
            required="star"
            error={errors.repeatUntil}
            hint={days.length > 1 ? repeatSummary(days) : "Up to a year after the first one."}
          >
            <div className="relative">
              <EventDayField
                id="repeatUntil"
                label="Last date"
                day={repeatUntil}
                onChange={(day) => onChange({ repeatUntil: day })}
                min={dayFromKey(startDay)}
                max={startDay ? dayFromKey(latestRepeatDay(startDay)) : null}
                invalid={Boolean(errors.repeatUntil)}
                disabled={disabled}
              />
            </div>
          </FormField>
        )}
      </div>
      {repeats === "CUSTOM" && (
        <CustomDates
          values={values}
          upDays={upDays}
          min={min}
          onChange={(customDates) => onChange({ customDates })}
          error={errors.customDates}
          disabled={disabled}
        />
      )}
    </>
  );
}
