import { CalendarPlus } from "lucide-react";
import { buttonClasses } from "@/app/components/ui/Button";
import { buildGoogleCalendarUrl } from "@/app/lib/google-calendar";
import type { EventInstance } from "@/app/types";

/**
 * Opens Google Calendar with the event filled in. Keep it outside any card
 * wrapping <Link>: an <a> inside an <a> is invalid HTML and React will warn.
 */
export default function AddToCalendarLink({
  event,
  iconOnPhone = false,
  className = "",
}: {
  event: EventInstance;
  /** Drops the words below lg, for a row with no room for them. */
  iconOnPhone?: boolean;
  className?: string;
}) {
  return (
    <a
      href={buildGoogleCalendarUrl(event, event.organizerName)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Add ${event.title} to Google Calendar`}
      className={buttonClasses("ghost", "sm", `whitespace-nowrap lg:text-base ${className}`)}
    >
      <CalendarPlus className="h-5 w-5 flex-none" aria-hidden="true" />
      <span className={iconOnPhone ? "hidden lg:inline" : ""}>Add to calendar</span>
    </a>
  );
}
