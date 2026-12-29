"use client";

/**
 * An on/off switch.
 *
 * `role="switch"` rather than a checkbox: both are two-state, but a screen
 * reader announces a switch as on or off, which is what this is, instead of
 * checked or unchecked, which reads as a choice being ticked.
 *
 * Takes a label it never draws. Every current caller renders its own heading
 * and description beside the switch, so drawing one here would duplicate it --
 * but a switch with no accessible name at all is announced as nothing.
 */
export default function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex after:absolute after:-inset-2 after:content-[''] h-8 w-[60px] flex-none cursor-pointer items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
        checked ? "bg-neon-yellow" : "bg-night-500"
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-6 w-6 transform rounded-full transition-transform duration-150 ${
          checked ? "translate-x-[30px] bg-night-900" : "translate-x-1 bg-white"
        }`}
      />
    </button>
  );
}
