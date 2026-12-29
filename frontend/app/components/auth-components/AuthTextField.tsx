"use client";

import { useId } from "react";

/** Labelled input for the sign up prompt. */
export default function AuthTextField({
  label,
  placeholder,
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
  placeholder?: string;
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

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[17px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        placeholder={placeholder}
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
        className={`h-[52px] w-full rounded-xl border-2 bg-night-900 px-4 text-[17px] text-white placeholder-haze-200 ${error ? "border-neon-red" : "border-night-400"} ${className}`}
      />
      {error ? (
        <p id={errorId} className="text-base text-neon-red">
          {error}
        </p>
      ) : (
        hint && <div className="text-base text-haze-200">{hint}</div>
      )}
    </div>
  );
}
