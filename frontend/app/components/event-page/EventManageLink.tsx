"use client";

import { Pencil } from "lucide-react";
import NightButton from "@/app/components/night/NightButton";
import { useCanManageClub } from "@/app/hooks/useCanManageClub";

/** Edit, for the people who run the event's club. Nothing for anyone else. */
export default function EventManageLink({ eventId, clubId }: { eventId: string; clubId: string }) {
  if (!useCanManageClub(clubId)) return null;
  return (
    <NightButton tone="ghost" href={`/manage/${clubId}/events/${eventId}/edit`}>
      <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
      Edit event
    </NightButton>
  );
}
