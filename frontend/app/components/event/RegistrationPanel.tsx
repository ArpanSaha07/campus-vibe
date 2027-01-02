"use client";

import { useNowPast } from "@/app/hooks/useNowPast";
import { eventDaysBetween, formatEventClock, formatEventDay } from "@/app/lib/event-zone";
import {
  hasRegistrationDates,
  registrationOf,
  registrationWhen,
  registrationWords,
} from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

/** `Today`, `Tomorrow` or `In 3 days`. */
function howFar(at: Date, now: Date): string {
  const days = eventDaysBetween(now, at);
  return days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`;
}

/**
 * Whether people can register now, and a line from opening to closing to the
 * event. Nothing for an event without registration dates, or one that is over.
 */
export default function RegistrationPanel({
  event,
  className = "",
}: {
  event: EventInstance;
  className?: string;
}) {
  const { registrationOpensAt: opens, registrationClosesAt: closes } = event;
  const now = useNowPast(opens, closes, event.dateTime, event.endTime);
  if (!hasRegistrationDates(event) || event.endTime <= now) return null;

  const words = registrationWords(event);
  const status = registrationOf(event, now);
  const title =
    status === "upcoming"
      ? `${words.opens} ${registrationWhen(opens!)}`
      : status === "open"
        ? words.open
        : words.closed;
  const note =
    status === "upcoming"
      ? howFar(opens!, now)
      : status === "open" && closes
        ? `Until ${registrationWhen(closes)}`
        : null;
  const steps = [
    { name: "Opens", at: opens },
    { name: "Closes", at: closes },
    { name: "Event", at: event.dateTime },
  ].filter((step): step is { name: string; at: Date } => Boolean(step.at))
    // A sale at the door can close after the event starts.
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const next = steps.findIndex(({ at }) => at > now);

  return (
    <div className={className}>
      <p className="font-display text-[19px] leading-tight font-bold">{title}</p>
      {note && <p className="mt-1 text-haze-200">{note}</p>}
      <ol className="mt-4 flex">
        {steps.map(({ name, at }, index) => (
          <li key={name} className="relative min-w-0 flex-1 pt-6 pr-2 text-sm">
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="absolute top-1.5 right-0 left-3.5 h-0.5 bg-night-500" />
            )}
            <span
              aria-hidden="true"
              className={`absolute top-0 left-0 h-3.5 w-3.5 rounded-full border-2 ${
                index === next
                  ? "border-neon-yellow bg-neon-yellow"
                  : at <= now
                    ? "border-night-400 bg-night-400"
                    : "border-night-400 bg-night-800"
              }`}
            />
            <span className="block font-semibold">
              {name}
              {index === next && <span className="sr-only">, next</span>}
            </span>
            <time dateTime={at.toISOString()} className="text-haze-200">
              {formatEventDay(at)}
              <br />
              {formatEventClock(at)}
            </time>
          </li>
        ))}
      </ol>
    </div>
  );
}
