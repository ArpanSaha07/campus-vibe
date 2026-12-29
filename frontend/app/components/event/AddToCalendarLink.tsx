import { CalendarPlus } from "lucide-react";
import { buildGoogleCalendarUrl } from "@/app/lib/google-calendar";
import type { EventInstance } from "@/app/types";

// Plain anchor to a prefilled Google Calendar form. Keep it outside any card
// wrapping <Link> — an <a> inside an <a> is invalid HTML and React will warn.

export default function AddToCalendarLink({
  event,
  className = "",
}: {
  event: EventInstance;
  className?: string;
}) {
  const href = buildGoogleCalendarUrl(event, event.organizerName);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Add ${event.title} to Google Calendar`}
      className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-neon-lavender transition-colors hover:text-white ${className}`}
    >
      <CalendarPlus className="h-4 w-4" aria-hidden="true" />
      Add to calendar
    </a>
  );
}
