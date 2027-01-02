"use client";

import { Bell, Check } from "lucide-react";
import { buttonClasses } from "@/app/components/ui/Button";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import type { EventInstance } from "@/app/types";

/** Remind me when registration opens. Pressing it again takes the reminder back; the event stays saved. */
export default function RemindButton({
  event,
  note,
  className = "",
}: {
  event: EventInstance;
  /** A second line: when it opens, where nothing beside the button says so. */
  note?: string;
  className?: string;
}) {
  const { on, toggle, error, clearError } = useEventFlag(event, "reminder");
  const Icon = on ? Check : Bell;
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={buttonClasses(on ? "yellow" : "pink", "lg", className)}
      >
        <Icon className="h-5 w-5" strokeWidth={on ? 3 : 2} aria-hidden="true" />
        <span className="flex flex-col">
          {on ? "Reminder set" : "Remind me"}
          {note && <span className="text-sm font-medium">{note}</span>}
        </span>
      </button>
      <Toast message={error} onDismiss={clearError} />
    </>
  );
}
