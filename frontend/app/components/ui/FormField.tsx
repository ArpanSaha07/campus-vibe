import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

/**
 * The one look of an input, a select and a textarea, exported rather than
 * wrapped in an Input component: the forms need the native elements with their
 * own attributes, and three thin wrappers forwarding props would be more code
 * than the string they share.
 */
export const inputClasses =
  "min-h-12 w-full rounded-control bg-night-700 px-4 py-2.5 text-base text-white ring-1 ring-night-400 transition-colors ring-inset placeholder:text-haze-300 hover:bg-night-600 focus:bg-night-600 disabled:cursor-not-allowed disabled:opacity-60";

/** The same with room for an icon laid over its start, at `left-4`. */
export const iconInputClasses = inputClasses.replace("px-4", "pr-4 pl-12");

/**
 * The same, plus the chevron a native select needs once `appearance-none` has
 * taken its own away. The image is `.select-chevron` in `globals.css`: a data
 * URI has spaces in it, which a Tailwind arbitrary value cannot carry.
 */
export const selectClasses = `${inputClasses} select-chevron cursor-pointer appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10`;

export const textareaClasses = `${inputClasses} block resize-y`;

/** A tick box or a radio button, in the browser's own shape and our yellow. */
export const checkClasses = "h-5 w-5 flex-none cursor-pointer accent-neon-yellow";

/**
 * Label, optional hint, optional error, wrapped around one control.
 *
 * `htmlFor` is required rather than optional: a label that is not bound to its
 * control is the most common way a form ends up unusable with a screen reader,
 * and it is invisible when testing by eye.
 */
export default function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  optional = false,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  /**
   * Marks the field required in the label.
   *
   * Says so where the decision is made rather than at submit time. It is a
   * word, not an asterisk: an asterisk needs a legend somewhere else on the
   * page to mean anything.
   *
   * `"star"` is for a form that does have the legend.
   *
   * It does NOT set the control's `required` attribute — that would hand
   * validation to the browser's own bubbles and pre-empt the messages in
   * `clubValidator`. Pass `aria-required` on the control for that half.
   */
  required?: boolean | "star";
  /** Says so in the label, for a field that sits among ones people do fill in. */
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="flex flex-wrap items-baseline gap-x-2 text-base font-semibold text-white"
      >
        {label}
        {required === "star" && (
          <span aria-hidden="true" className="-ml-1 text-neon-yellow">
            *
          </span>
        )}
        {required === true && <span className="text-sm font-normal text-haze-200">Required</span>}
        {optional && <span className="text-base font-normal text-haze-200">Optional</span>}
      </label>
      <div className="mt-2">{children}</div>
      {/* Hint is hidden once there is an error: two lines of small print under
          one field, one of them stale, is worse than the error alone. */}
      {error ? (
        <p className="mt-1.5 text-sm text-neon-red">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-haze-200">{hint}</p>
      ) : null}
    </div>
  );
}

/** An input with an icon laid over its start. */
export function IconInput({ Icon, ...input }: { Icon: LucideIcon } & ComponentProps<"input">) {
  return (
    <div className="relative">
      <Icon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-haze-200"
      />
      <input {...input} className={iconInputClasses} />
    </div>
  );
}
