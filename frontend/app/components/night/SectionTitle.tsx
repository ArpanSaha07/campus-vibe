import Link from "next/link";
import type { ReactNode } from "react";

/** A section heading, with an optional link to the rest of the list. */
export default function SectionTitle({
  children,
  moreHref,
  moreLabel,
  id,
}: {
  children: ReactNode;
  moreHref?: string;
  moreLabel?: string;
  id?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2
        id={id}
        className="font-neon text-2xl leading-[1.15] font-bold text-balance lg:text-[34px] lg:leading-[1.1]"
      >
        {children}
      </h2>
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
