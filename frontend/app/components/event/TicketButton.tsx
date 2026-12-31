"use client";

import { useState } from "react";
import { Check, Ticket } from "lucide-react";
import Button, { buttonClasses } from "@/app/components/ui/Button";
import { isFree } from "@/app/lib/event-text";
import type { EventInstance } from "@/app/types";

/**
 * Get tickets, for an event whose club sells them on another site. CampusVibe
 * cannot see that sale, so it asks once the ticket page has been opened, and the
 * answer is what puts somebody on the club's list.
 */
export default function TicketButton({
  event,
  going,
  onToggleGoing,
  className = "",
}: {
  event: EventInstance & { ticketUrl: string };
  going: boolean;
  onToggleGoing: () => void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const price = event.price && !isFree(event) ? event.price : null;

  if (going) {
    return (
      <div className={`flex flex-col gap-2 ${className}`}>
        <button
          type="button"
          onClick={onToggleGoing}
          aria-pressed="true"
          className={buttonClasses("yellow", "lg", "w-full")}
        >
          <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
          You have a ticket
        </button>
        <Button tone="ghost" size="sm" href={event.ticketUrl} external>
          Open the ticket page
        </Button>
      </div>
    );
  }

  if (asking) {
    return (
      <div role="group" aria-label="Did you get your ticket?" className={`flex flex-col gap-2 ${className}`}>
        <p role="status" className="font-display text-lg font-bold">
          Did you get your ticket?
        </p>
        <div className="flex gap-2">
          <Button onClick={onToggleGoing} className="flex-1 px-3!">
            Yes, I have it
          </Button>
          <Button tone="ghost" onClick={() => setAsking(false)} className="flex-1 px-3!">
            Not yet
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <Button size="lg" href={event.ticketUrl} external onClick={() => setAsking(true)} className="w-full">
        <Ticket className="h-5 w-5" aria-hidden="true" />
        {price ? `Get tickets, ${price}` : "Get tickets"}
      </Button>
      <button
        type="button"
        onClick={onToggleGoing}
        className="min-h-11 cursor-pointer text-base font-semibold text-haze-200 hover:text-white"
      >
        I already have a ticket
      </button>
    </div>
  );
}
