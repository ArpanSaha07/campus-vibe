import { selectClasses } from "@/app/components/ui/FormField";
import { formatEventClock, fromEventInputValue } from "@/app/lib/event-zone";

const pad = (n: number) => String(n).padStart(2, "0");

/** Every quarter of an hour, `00:00` to `23:45`. */
const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`);

// Any day without a clock change does: only the clock is printed.
const clockLabel = (time: string) => formatEventClock(fromEventInputValue(`2027-01-15T${time}`)!);

/** A time from a list. */
export default function EventTimeSelect({
  label,
  time,
  onChange,
  invalid = false,
  disabled,
  className = "",
}: {
  /** For screen readers. */
  label: string;
  /** `22:00`, or empty. */
  time: string;
  onChange: (time: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  // An event saved at 7:10 keeps its time.
  const times = !time || TIMES.includes(time) ? TIMES : [...TIMES, time].sort();
  return (
    <select
      value={time}
      onChange={(event) => onChange(event.target.value)}
      aria-label={label}
      aria-invalid={invalid}
      disabled={disabled}
      className={`${selectClasses} ${className}`}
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
  );
}
