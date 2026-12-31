"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ClubCover from "@/app/components/club-page/ClubCover";
import ClubRoleBadge from "@/app/components/manage/ClubRoleBadge";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { getClubById } from "@/app/lib/club";
import { titleSize } from "@/app/lib/event-text";
import type { ManagedClub } from "@/app/types";

/** A club you run, as a photo that opens its dashboard. */
export default function ManagedClubCard({ club }: { club: ManagedClub }) {
  // The list of clubs you run carries no photos. Without one the card shows the
  // dance floor, so a failure costs only the picture.
  const [cover, setCover] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    getClubById(club.clubId)
      .then((full) => {
        if (!cancelled) setCover(full?.images[0]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [club.clubId]);

  return (
    <Link
      href={`/manage/${club.clubId}`}
      className="relative isolate flex min-h-[210px] flex-col justify-end overflow-hidden rounded-card bg-night-800 p-4 lg:min-h-[380px] lg:p-6"
    >
      <ClubCover photo={cover} sizes="(max-width: 1023px) 100vw, 666px" />
      <ClubRoleBadge role={club.role} className="absolute top-3.5 right-3.5" />
      <span className="flex items-center gap-3.5 lg:gap-5">
        <InitialsTile
          name={club.clubName}
          image={club.logo}
          className="h-[60px] w-[60px] text-lg lg:h-[88px] lg:w-[88px] lg:text-[28px]"
        />
        <span className="min-w-0 flex-1">
          <span
            lang="en"
            className={`font-display block leading-[1.1] font-black break-words hyphens-auto ${titleSize(
              club.clubName,
              "text-xl lg:text-[26px] xl:text-[34px]",
              "text-lg lg:text-xl xl:text-2xl",
              "text-base lg:text-xl",
            )}`}
          >
            {club.clubName}
          </span>
          <span className="mt-1 block text-haze-200 lg:mt-1.5 lg:text-lg">
            {club.followers.toLocaleString("en-US")}{" "}
            {club.followers === 1 ? "follower" : "followers"}
          </span>
        </span>
        <ArrowRight className="h-6 w-6 flex-none max-lg:hidden lg:h-7 lg:w-7" aria-hidden="true" />
      </span>
    </Link>
  );
}
