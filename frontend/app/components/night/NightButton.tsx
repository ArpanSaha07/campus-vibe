import Link from "next/link";
import type { ReactNode } from "react";

/**
 * pink: the one main action of a screen · white: the same weight on a colour or
 * beside a pink one · ghost: raised panel, for secondary actions · outline: a
 * lavender ring · midnight: on a lit surface.
 */
type Tone = "pink" | "white" | "ghost" | "outline" | "midnight" | "yellow" | "lavender";
type Size = "sm" | "md" | "lg";

const tones: Record<Tone, string> = {
  pink: "bg-neon-pink text-night-900 hover:bg-[#ff6cab]",
  white: "bg-white text-night-900 hover:bg-haze-100",
  yellow: "bg-neon-yellow text-night-900 hover:bg-[#ffe27a]",
  lavender: "bg-neon-lavender text-night-900 hover:bg-[#c3a8ff]",
  ghost: "bg-night-600 text-white hover:bg-night-500",
  outline: "border-2 border-neon-lavender text-white hover:bg-night-600",
  midnight: "bg-night-900 text-white hover:bg-night-600",
};

// 44px is the smallest a finger hits reliably, so it is the smallest there is.
const sizes: Record<Size, string> = {
  sm: "min-h-11 rounded-[10px] px-4 text-[15px]",
  md: "min-h-12 rounded-[10px] px-5 text-base",
  lg: "min-h-14 rounded-xl px-7 text-lg",
};

export function nightButtonClasses(tone: Tone = "pink", size: Size = "md", extra = "") {
  return `inline-flex cursor-pointer items-center justify-center gap-2.5 text-center leading-tight font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${tones[tone]} ${sizes[size]} ${extra}`;
}

interface NightButtonProps {
  children: ReactNode;
  tone?: Tone;
  size?: Size;
  className?: string;
  href?: string;
  /** With `href`: opens a new tab, for links off the site. */
  external?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  "aria-pressed"?: boolean;
  "aria-label"?: string;
}

export default function NightButton({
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
}: NightButtonProps) {
  const classes = nightButtonClasses(tone, size, className);
  if (href && external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...aria}>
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
