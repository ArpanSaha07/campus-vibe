"use client";

import { useState } from "react";
import { Check, ExternalLink, Ticket } from "lucide-react";
import Button, { buttonClasses } from "@/app/components/ui/Button";
import { isFree } from "@/app/lib/event-text";
import { registrationWords } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

const WORDS = {
  ticket: {
    open: "Get tickets",
    question: "Did you get your ticket?",
    yes: "Yes, I have it",
    already: "I already have a ticket",
    done: "You have a ticket",
    again: "Open the ticket page",
  },
  registration: {
    open: "Save your spot",
    question: "Did you register?",
    yes: "Yes, I did",
    already: "I already registered",
    done: "You're going",
    again: "Open the registration page",
  },
};

/**
 * Get tickets, or Save your spot, for an event whose club signs people up on
 * another site. CampusVibe cannot see that, so it asks once the page has been
 * opened, and the answer is what puts somebody on the club's list.
 */
export default function SignUpLinkButton({
  event,
  going,
  closed = false,
  onToggleGoing,
  className = "",
}: {
  event: EventInstance & { ticketUrl: string };
  going: boolean;
  /** Registration, or the sale, is over. Somebody who was in time can still say so. */
  closed?: boolean;
  onToggleGoing: () => void;
  className?: string;
}) {
  const [asking, setAsking] = useState(false);
  const paid = !isFree(event);
  const words = WORDS[paid ? "ticket" : "registration"];
  const Icon = paid ? Ticket : ExternalLink;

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
          {words.done}
        </button>
        <Button tone="ghost" size="sm" href={event.ticketUrl} external>
          {words.again}
        </Button>
      </div>
    );
  }

  if (asking && !closed) {
    return (
      <div role="group" aria-label={words.question} className={`flex flex-col gap-2 ${className}`}>
        <p role="status" className="font-display text-lg font-bold">
          {words.question}
        </p>
        <div className="flex gap-2">
          <Button onClick={onToggleGoing} className="flex-1 px-3!">
            {words.yes}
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
      {closed ? (
        <Button size="lg" tone="ghost" disabled className="w-full">
          {registrationWords(event).closed}
        </Button>
      ) : (
        <Button size="lg" href={event.ticketUrl} external onClick={() => setAsking(true)} className="w-full">
          <Icon className="h-5 w-5" aria-hidden="true" />
          {paid && event.price ? `${words.open}, ${event.price}` : words.open}
        </Button>
      )}
      <button
        type="button"
        onClick={onToggleGoing}
        className="min-h-11 cursor-pointer text-base font-semibold text-haze-200 hover:text-white"
      >
        {words.already}
      </button>
    </div>
  );
}
