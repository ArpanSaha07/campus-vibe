"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import InvitePanel from "@/app/components/event/InvitePanel";
import Sheet from "@/app/components/ui/Sheet";
import { usePopover } from "@/app/hooks/usePopover";
import type { EventInstance } from "@/app/types";

const TITLE = "Bring your friends";

/** On a card or a row. Opens the invitation over the page. */
export function InviteIconButton({
  event,
  labelled = false,
  className = "h-11 w-11 bg-night-900 text-white hover:bg-night-600",
}: {
  event: EventInstance;
  /** Prints Invite friends beside the icon. */
  labelled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Invite friends to ${event.title}`}
        className={`flex cursor-pointer items-center justify-center gap-2.5 ${className}`}
      >
        <Send className="h-5 w-5 flex-none" aria-hidden="true" />
        {labelled && "Invite friends"}
      </button>
      {open && (
        <Sheet title={TITLE} onClose={() => setOpen(false)}>
          <InvitePanel event={event} />
        </Sheet>
      )}
    </>
  );
}

/**
 * The labelled button on the event page. On desktop the panel hangs from the
 * button; on a phone there is no room for that, so it is a bottom sheet.
 */
export default function InviteButton({
  event,
  className = "",
}: {
  event: EventInstance;
  className?: string;
}) {
  const [open, setOpen] = useState<"panel" | "sheet" | null>(null);
  const ref = usePopover(open === "panel", () => setOpen(null));

  function toggle() {
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    setOpen(open ? null : wide ? "panel" : "sheet");
  }

  return (
    <div ref={ref}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open !== null}
        className={`flex cursor-pointer items-center gap-2.5 px-4 text-[17px] font-bold text-white hover:bg-night-600 lg:px-5 ${
          open === "panel" ? "bg-night-600" : "bg-night-900"
        } ${className}`}
      >
        <Send className="h-5 w-5" aria-hidden="true" />
        Invite friends
      </button>
      {open === "panel" && (
        <section
          aria-label="Invite friends"
          className="absolute top-[58px] right-0 z-10 flex w-[400px] flex-col gap-3.5 rounded-card bg-night-800 p-5 shadow-panel"
        >
          <h2 className="font-display text-xl leading-tight font-bold">{TITLE}</h2>
          <InvitePanel event={event} />
        </section>
      )}
      {open === "sheet" && (
        <Sheet title={TITLE} onClose={() => setOpen(null)}>
          <InvitePanel event={event} />
        </Sheet>
      )}
    </div>
  );
}
