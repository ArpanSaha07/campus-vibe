"use client";

import { CalendarPlus } from "lucide-react";
import Button from "@/app/components/ui/Button";
import { useNowPast } from "@/app/hooks/useNowPast";
import { buildGoogleCalendarUrl, buildOpeningCalendarUrl } from "@/app/lib/google-calendar";
import { registrationOf } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/** Puts the event in Google Calendar, or, until registration opens, the opening. */
export default function CalendarButton({ event, iconOnly = false }: { event: EventInstance; iconOnly?: boolean }) {
  const now = useNowPast(event.registrationOpensAt);
  const upcoming = registrationOf(event, now) === "upcoming";
  const label = upcoming ? "Add opening to Google Calendar" : "Add to Google Calendar";
  const href = upcoming ? buildOpeningCalendarUrl(event) : buildGoogleCalendarUrl(event, event.organizerName);
  return iconOnly ? (
    <Button tone="ghost" size="lg" href={href} external aria-label={label} className="w-[58px] flex-none px-0!">
      <CalendarPlus className="h-6 w-6" aria-hidden="true" />
    </Button>
  ) : (
    <Button tone="outline" size="lg" href={href} external>
      <CalendarPlus className="h-5 w-5" aria-hidden="true" />
      {label}
    </Button>
  );
}
