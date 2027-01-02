"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MOSAIC_SIZE } from "@/app/components/home/EventMosaic";
import CheckboxField from "@/app/components/ui/CheckboxField";
import { revalidateEvents } from "@/app/lib/actions/revalidate";
import { useAuth } from "@/app/lib/auth-context";
import { parseApiError } from "@/app/lib/auth-errors";
import { listHomepageEvents, setOnHomepage } from "@/app/lib/event";
import { eventPath } from "@/app/lib/event-path";
import { hasEnded } from "@/app/lib/event-time";
import { isAdmin } from "@/app/lib/user";
import type { EventInstance } from "@/app/types";

/** Puts the event first on the homepage. Platform admins only, which the backend checks again. */
export default function HomepageCheckbox({ event }: { event: EventInstance }) {
  const { user } = useAuth();
  // An old date of an event that repeats can still speak for the later ones.
  if (!isAdmin(user) || (hasEnded(event) && !event.seriesId)) return null;
  return <Choice event={event} />;
}

const isSame = (a: EventInstance, b: EventInstance) =>
  a.eventId === b.eventId || (a.seriesId != null && a.seriesId === b.seriesId);

function Choice({ event }: { event: EventInstance }) {
  // Asked for here, because the page itself may be five minutes old. Null until it is in.
  const [chosen, setChosen] = useState<EventInstance[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listHomepageEvents()
      .then((events) => !cancelled && setChosen(events))
      .catch(() => !cancelled && setError("The homepage events did not load. Reload the page to try again."));
    return () => {
      cancelled = true;
    };
  }, []);

  const checked = chosen?.some((other) => isSame(other, event)) ?? false;
  const full = !checked && (chosen?.length ?? 0) >= MOSAIC_SIZE;

  const change = async (show: boolean) => {
    setSaving(true);
    setError("");
    try {
      await setOnHomepage(event.eventId, show);
      setChosen((now) =>
        show ? [...(now ?? []), event] : (now ?? []).filter((other) => !isSame(other, event)),
      );
    } catch (failure) {
      setError(parseApiError(failure, "That did not save. Try again."));
      setSaving(false);
      return;
    }
    // Saved by now, so a failure here only means the homepage follows a few minutes later.
    await revalidateEvents().catch((failure) => console.error("The homepage was not refreshed:", failure));
    setSaving(false);
  };

  return (
    <section aria-label="Homepage" className="w-full max-w-[700px] rounded-card bg-night-800 p-5">
      <CheckboxField
        id="on-homepage"
        label="Show on homepage"
        checked={checked}
        onChange={change}
        disabled={chosen === null || saving}
        full={full}
        hint={
          full ? (
            <>
              <p>The homepage has its {MOSAIC_SIZE} events. Open one and take it off to make room:</p>
              <ul className="mt-1">
                {chosen?.map((other) => (
                  <li key={other.eventId}>
                    <Link
                      href={eventPath(other)}
                      className="inline-flex min-h-11 items-center font-semibold text-white underline"
                    >
                      {other.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>
              Shown first, under Featured{event.seriesId ? ", with its next date" : ""}.
              {chosen && ` ${chosen.length} of ${MOSAIC_SIZE} places taken.`}
            </p>
          )
        }
      />
      {error && (
        <p role="alert" className="mt-2 text-neon-red">
          {error}
        </p>
      )}
    </section>
  );
}
