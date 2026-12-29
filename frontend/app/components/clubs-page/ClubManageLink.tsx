"use client";

import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useCanManageClub } from "@/app/hooks/useCanManageClub";

/** A shortcut to the dashboard, for the people who run this club. Desktop only. */
export default function ClubManageLink({ clubId, name }: { clubId: string; name: string }) {
  if (!useCanManageClub(clubId)) return null;
  return (
    <Link
      href={`/manage/${clubId}`}
      aria-label={`Manage ${name}`}
      className="absolute top-5 right-5 z-10 hidden h-11 items-center gap-2 rounded-[10px] bg-night-600 px-3.5 text-[15px] font-semibold hover:bg-night-500 lg:flex"
    >
      <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
      Manage
    </Link>
  );
}
