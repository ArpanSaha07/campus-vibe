import { X } from "lucide-react";
import EventTimeSelect from "@/app/components/event-form/EventTimeSelect";
import MonthCalendar from "@/app/components/ui/MonthCalendar";
import { dayFromKey, dayKey } from "@/app/lib/agenda";
import { joinDateTime, type EventFormValues } from "@/app/lib/event-form";
import { atUsualTime, dayLabel, latestRepeatDay, repeatSummary } from "@/app/lib/event-repeat";
import { shiftLocalDateTime } from "@/app/lib/event-time";
import { fromEventInputValue } from "@/app/lib/event-zone";
import type { EventDate } from "@/app/types";

const dates = (days: string[]) => days.map((day) => dayFromKey(day)!);
const clockOf = (value: string) => value.split("T")[1] ?? "";

/** How long the event runs, or null until both ends are picked. */
function usualLength({ startDay, startTime, endDay, endTime }: EventFormValues): number | null {
  const start = fromEventInputValue(joinDateTime(startDay, startTime));
  const end = fromEventInputValue(joinDateTime(endDay, endTime));
  return start && end && end > start ? end.getTime() - start.getTime() : null;
}

/** Days from a calendar, each at the event's own time until it gets another. */
export default function CustomDates({
  values,
  upDays,
  min,
  onChange,
  error,
  disabled,
}: {
  values: EventFormValues;
  /** The other days the event is up on already. They stay. */
  upDays: string[];
  min: Date | null;
  onChange: (customDates: EventDate[]) => void;
  error?: string;
  disabled: boolean;
}) {
  const { startDay, startTime, customDates } = values;
  const length = usualLength(values);
  const taken = startDay ? [startDay, ...upDays] : upDays;
  const all = [...new Set([...taken, ...customDates.map(({ day }) => day)])].sort();

  function toggle(day: string) {
    if (disabled) return;
    onChange(
      customDates.some((date) => date.day === day)
        ? customDates.filter((date) => date.day !== day)
        : [...customDates, ...atUsualTime([day])].sort((a, b) => a.day.localeCompare(b.day)),
    );
  }

  const change = (day: string, times: Partial<EventDate>) =>
    onChange(customDates.map((date) => (date.day === day ? { ...date, ...times } : date)));

  const endAfter = (day: string, start: string) =>
    length === null ? "" : clockOf(shiftLocalDateTime(joinDateTime(day, start), length));

  return (
    <div className="grid gap-5 xl:grid-cols-[20rem_minmax(0,1fr)] xl:gap-8">
      <div
        role="group"
        aria-label="Dates"
        className="w-full max-w-96 self-start rounded-card bg-night-900 p-4"
        // Where a refused form goes, when there is no list yet.
        tabIndex={error ? -1 : undefined}
        data-form-error={error ? true : undefined}
      >
        <MonthCalendar
          key={startDay}
          value={null}
          opensOn={dayFromKey(startDay)}
          chosen={dates(customDates.map(({ day }) => day))}
          locked={dates(taken)}
          onSelect={(day) => toggle(dayKey(day))}
          min={min}
          max={startDay ? dayFromKey(latestRepeatDay(startDay)) : null}
        />
      </div>
      <div className="min-w-0">
        <p className="font-semibold" aria-live="polite">
          {all.length > 1 ? repeatSummary(all) : "Pick the other dates in the calendar."}
        </p>
        <p className="mt-1 text-sm text-haze-200">
          {upDays.length > 0 && "To take away a date that is already up, delete it from the club's events. "}
          {customDates.length > 0
            ? "A new date has the time above, unless you change it."
            : "Tap a day to add it, and again to remove it."}
        </p>
        {error && <p className="mt-1.5 text-sm text-neon-red">{error}</p>}
        {customDates.length > 0 && (
          <ul className="mt-4 flex flex-col gap-4 sm:gap-2 xl:max-h-[26rem] xl:overflow-y-auto xl:p-0.5">
            {customDates.map((date) => {
              const label = dayLabel(date.day);
              const start = date.startTime ?? startTime;
              const usualEnd = endAfter(date.day, start);
              return (
                <li
                  key={date.day}
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_44px] items-center gap-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1fr)_44px]"
                >
                  <span className="font-semibold max-sm:col-span-2">{label}</span>
                  <EventTimeSelect
                    label={`${label}, starts`}
                    time={start}
                    onChange={(time) => change(date.day, { startTime: time === startTime ? null : time })}
                    disabled={disabled}
                    className="max-sm:row-start-2"
                  />
                  <EventTimeSelect
                    label={`${label}, ends`}
                    time={date.endTime ?? usualEnd}
                    onChange={(time) => change(date.day, { endTime: time === usualEnd ? null : time })}
                    disabled={disabled}
                    className="max-sm:row-start-2"
                  />
                  <button
                    type="button"
                    onClick={() => toggle(date.day)}
                    aria-label={`Remove ${label}`}
                    disabled={disabled}
                    className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-control bg-night-600 hover:bg-night-500"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
