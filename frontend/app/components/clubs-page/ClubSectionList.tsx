"use client";

import { useState } from "react";
import ClubManageLink from "@/app/components/clubs-page/ClubManageLink";
import ClubTile from "@/app/components/club/ClubTile";
import SectionTitle from "@/app/components/night/SectionTitle";
import type { ClubSection } from "@/app/lib/club-directory";

/** One row on desktop. A phone shows three of them. */
const PREVIEW = 4;
const PHONE_PREVIEW = 3;

/** One category: a row of clubs, and a button for the rest. */
export default function ClubSectionList({
  section,
  expanded = false,
}: {
  section: ClubSection;
  /** Shows every club, for when the list is already narrowed down. */
  expanded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { label, hue, clubs } = section;
  const all = expanded || open;
  const titleId = `clubs-${section.slug}`;

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3.5 lg:gap-6">
      <div className="flex items-end justify-between gap-4">
        <SectionTitle id={titleId}>{label}</SectionTitle>
        {!expanded && clubs.length > PHONE_PREVIEW && (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label={open ? `Show fewer in ${label}` : `See all ${clubs.length} in ${label}`}
            className={`-my-2.5 min-h-11 flex-none cursor-pointer text-base font-semibold text-haze-200 hover:text-white ${
              clubs.length <= PREVIEW ? "lg:hidden" : ""
            }`}
          >
            {open ? "Show fewer" : `See all ${clubs.length}`}
          </button>
        )}
      </div>
      <div className="grid gap-2 lg:grid-cols-4 lg:gap-5">
        {(all ? clubs : clubs.slice(0, PREVIEW)).map((club, index) => (
          <ClubTile
            key={club.clubId}
            club={club}
            hue={hue}
            action={<ClubManageLink clubId={club.clubId} name={club.name} />}
            className={!all && index >= PHONE_PREVIEW ? "max-lg:hidden" : ""}
          />
        ))}
      </div>
    </section>
  );
}
