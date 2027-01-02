"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useNowPast } from "@/app/hooks/useNowPast";
import { hasEnded } from "@/app/lib/event-time";
import { useMyEvents } from "@/app/lib/my-events-context";
import { getNotificationPreferences } from "@/app/lib/profile";
import { registrationOf } from "@/app/lib/registration";
import type { EventInstance } from "@/app/types";

const NAMES_NOTE = "The club sees the names of the people going.";

/** One line under the button: what pressing it does. */
export default function SpotNote({ event, className = "" }: { event: EventInstance; className?: string }) {
  const { going, reminder } = useMyEvents().flagsOf(event.eventId);
  const now = useNowPast(event.registrationOpensAt, event.endTime);
  const waiting = registrationOf(event, now) === "upcoming" && !going;
  const emailsOff = useEmailsOff(waiting && reminder);

  if (hasEnded(event, now)) return null;
  return (
    <p className={`text-center text-sm text-haze-200 ${className}`}>
      {!waiting ? (
        NAMES_NOTE
      ) : !reminder ? (
        "We can email you about an hour before it opens."
      ) : emailsOff ? (
        <>
          Your registration emails are off.{" "}
          <Link href="/profile/edit/notifications" className="font-semibold text-white underline">
            Turn them on in Settings
          </Link>
        </>
      ) : (
        "We will email you about an hour before it opens."
      )}
    </p>
  );
}

/** Whether Settings stops the email this person just asked for. */
function useEmailsOff(asked: boolean): boolean {
  const [off, setOff] = useState(false);
  useEffect(() => {
    if (!asked) return;
    let cancelled = false;
    getNotificationPreferences()
      .then((preferences) => {
        // Absent from a backend deployed before V66.
        if (!cancelled) setOff(preferences.registrationReminders === false);
      })
      // The reminder itself is set, so this is not worth an error.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [asked]);
  return off;
}
