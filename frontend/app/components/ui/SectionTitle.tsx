import Link from "next/link";
import type { ReactNode } from "react";

const sizes = {
  lg: "text-2xl leading-[1.15] lg:text-[34px] lg:leading-[1.1]",
  /** For a heading inside a dashboard, a form or a panel. */
  md: "text-xl leading-tight lg:text-2xl",
};

/** A section heading, with an optional line under it and a link to the rest of the list. */
export default function SectionTitle({
  children,
  subtitle,
  size = "lg",
  moreHref,
  moreLabel = "See all",
  id,
}: {
  children: ReactNode;
  subtitle?: string;
  size?: keyof typeof sizes;
  moreHref?: string;
  moreLabel?: string;
  id?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 id={id} className={`font-display font-bold text-balance ${sizes[size]}`}>
          {children}
        </h2>
        {subtitle && <p className="mt-2 max-w-2xl text-haze-200">{subtitle}</p>}
      </div>
      {moreHref && (
        <Link
          href={moreHref}
          className="-my-2.5 inline-flex min-h-11 flex-none items-center text-base font-semibold text-haze-200 hover:text-white"
        >
          {moreLabel}
        </Link>
      )}
    </div>
  );
}
