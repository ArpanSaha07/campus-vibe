import Link from "next/link";
import type { ReactNode } from "react";

/**
 * pink: the one main action of a screen · white: the same weight on a colour or
 * beside a pink one · ghost: raised panel, for secondary actions · outline: a
 * lavender ring · midnight: on a lit surface · danger: removes something for good.
 */
type Tone = "pink" | "white" | "ghost" | "outline" | "midnight" | "yellow" | "lavender" | "danger";
type Size = "sm" | "md" | "lg";

const tones: Record<Tone, string> = {
  pink: "bg-neon-pink text-night-900 hover:bg-neon-pink-bright",
  white: "bg-white text-night-900 hover:bg-haze-100",
  yellow: "bg-neon-yellow text-night-900 hover:bg-neon-yellow-bright",
  lavender: "bg-neon-lavender text-night-900 hover:bg-neon-lavender-bright",
  ghost: "bg-night-600 text-white hover:bg-night-500",
  outline: "border-2 border-neon-lavender text-white hover:bg-night-600",
  danger: "border-2 border-neon-red text-neon-red hover:bg-neon-red hover:text-night-900",
  midnight: "bg-night-900 text-white hover:bg-night-600",
};

// 44px is the smallest a finger hits reliably, so it is the smallest there is.
const sizes: Record<Size, string> = {
  sm: "min-h-11 rounded-control px-4 text-sm",
  md: "min-h-12 rounded-control px-5 text-base",
  lg: "min-h-14 rounded-xl px-7 text-lg",
};

export function buttonClasses(tone: Tone = "pink", size: Size = "md", extra = "") {
  return `inline-flex cursor-pointer items-center justify-center gap-2.5 text-center leading-tight font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${tones[tone]} ${sizes[size]} ${extra}`;
}

interface ButtonProps {
  children: ReactNode;
  tone?: Tone;
  size?: Size;
  className?: string;
  href?: string;
  /** With `href`: opens a new tab, for links off the site. */
  external?: boolean;
  /** With `external` too, for what to do once the link has been opened. */
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  "aria-pressed"?: boolean;
  "aria-label"?: string;
}

export default function Button({
  children,
  tone,
  size,
  className,
  href,
  external,
  onClick,
  type = "button",
  disabled,
  ...aria
}: ButtonProps) {
  const classes = buttonClasses(tone, size, className);
  if (href && external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        className={classes}
        {...aria}
      >
        {children}
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} className={classes} {...aria}>
        {children}
      </Link>
    );
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes} {...aria}>
      {children}
    </button>
  );
}
