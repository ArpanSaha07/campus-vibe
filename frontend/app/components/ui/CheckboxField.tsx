import { Check } from "lucide-react";
import type { ReactNode } from "react";

/** A box to tick, with its label beside it and a line under it. */
export default function CheckboxField({
  id,
  label,
  hint,
  checked,
  onChange,
  disabled = false,
  full = false,
}: {
  id: string;
  label: string;
  hint: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** No place is left, so it can only be unticked. */
  full?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className={`flex min-h-6 items-center gap-3.5 font-semibold ${
          full && !checked ? "cursor-not-allowed text-haze-200" : "cursor-pointer"
        }`}
      >
        <span className="relative h-6 w-6 flex-none">
          <input
            type="checkbox"
            id={id}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            disabled={disabled || (full && !checked)}
            aria-describedby={`${id}-hint`}
            className="peer block h-6 w-6 cursor-pointer appearance-none rounded-md border-2 border-neon-lavender bg-night-700 checked:border-neon-yellow checked:bg-neon-yellow disabled:cursor-not-allowed disabled:opacity-50"
          />
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className="pointer-events-none absolute inset-1 h-4 w-4 text-night-900 opacity-0 peer-checked:opacity-100"
          />
        </span>
        {label}
      </label>
      <div id={`${id}-hint`} className="mt-1 pl-[38px] text-haze-200">
        {hint}
      </div>
    </div>
  );
}
