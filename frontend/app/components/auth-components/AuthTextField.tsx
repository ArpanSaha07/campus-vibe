"use client";

import { useId } from "react";

// Labelled input for the auth modal.
// Styling follows docs/design-guidelines.md — mist-100 fill, radius 12,
// transparent border that turns lavender on focus.

export default function AuthTextField({
  label,
  type = "text",
  value,
  onChange,
  error,
  hint,
  autoComplete,
  disabled,
  required = true,
  inputMode,
  maxLength,
  className = "",
  autoFocus,
}: {
  label: string;
  type?: "text" | "email";
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Neutral note under the field. Ignored when `error` is set. */
  hint?: React.ReactNode;
  autoComplete?: string;
  disabled?: boolean;
  required?: boolean;
  inputMode?: "numeric";
  maxLength?: number;
  className?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  const borderClasses = error
    ? "border-alert-600 bg-white"
    : "border-transparent bg-mist-100 focus:bg-white focus:border-lavender-300";

  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-900">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        disabled={disabled}
        inputMode={inputMode}
        maxLength={maxLength}
        required={required}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`w-full rounded-xl border px-4 py-2.5 text-ink-900 outline-none transition-colors
          ${borderClasses} ${className}`}
      />
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm text-alert-600">
          {error}
        </p>
      ) : (
        hint && <div className="mt-1.5 text-sm text-ink-600">{hint}</div>
      )}
    </div>
  );
}
