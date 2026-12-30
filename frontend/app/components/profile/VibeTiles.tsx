"use client";

import Link from "next/link";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { hueAt, LIT } from "@/app/lib/hues";
import { labelFor } from "@/app/lib/taxonomy";

/** Two rows on a wide screen. Someone who picked forty gets the rest behind a link. */
const SHOWN = 16;

const tile =
  "font-display flex min-h-[84px] items-end rounded-control p-3 text-[13px] leading-tight font-bold min-[360px]:text-[15px] lg:min-h-[124px]";

/** Interests as a lit floor. */
export default function VibeTiles({ slugs }: { slugs: string[] }) {
  const { interests, failed } = useInterestCatalogue();
  // Without the names there is nothing readable to show, so hold the space.
  if (!interests && !failed) return <div className="h-[84px] lg:h-[124px]" />;

  const rest = slugs.length > SHOWN ? slugs.length - SHOWN + 1 : 0;
  return (
    <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
      {slugs.slice(0, rest ? SHOWN - 1 : SHOWN).map((slug, index) => (
        <li key={slug} className={`${tile} text-night-900 ${LIT[hueAt(index)]}`}>
          <span lang="en" className="min-w-0 break-words hyphens-auto">
            {labelFor(interests ?? [], slug)}
          </span>
        </li>
      ))}
      {rest > 0 && (
        <li>
          <Link
            href="/profile/edit/interests"
            className={`${tile} h-full bg-night-800 hover:bg-night-700`}
          >
            {rest} more
          </Link>
        </li>
      )}
    </ul>
  );
}
