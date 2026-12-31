"use client";

import { useEffect, useState } from "react";
import EventForm from "@/app/components/event-form/EventForm";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import { getManagedClub } from "@/app/lib/club-admin-requests";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import type { ManagedClub } from "@/app/types";

/**
 * The event form with the clubs this person runs to choose from.
 *
 * `clubId` is the club whose dashboard they came from. A platform admin runs
 * every club and is listed for none, so that one is asked for by itself.
 */
export default function CreateEvent({ clubId }: { clubId?: string }) {
  const { clubs, ready, failed } = useManagedClubs();
  const listed = clubs.some((club) => club.clubId === clubId);
  /** Null once the server has said no, or did not answer. */
  const [asked, setAsked] = useState<ManagedClub | null | undefined>(undefined);
  const mustAsk = ready && clubId !== undefined && !listed;

  useEffect(() => {
    if (!mustAsk) return;
    let cancelled = false;
    getManagedClub(clubId)
      .catch(() => null)
      .then((club) => {
        if (!cancelled) setAsked(club);
      });
    return () => {
      cancelled = true;
    };
  }, [mustAsk, clubId]);

  const waiting = !ready || (mustAsk && asked === undefined);
  const choices = asked ? [asked, ...clubs] : clubs;

  if (!waiting && choices.length > 0) {
    const chosen = choices.some((club) => club.clubId === clubId) ? clubId : undefined;
    return (
      <EventForm
        clubs={choices}
        // The one club case is the common one, so it is chosen rather than asked.
        initialClub={chosen ?? (choices.length === 1 ? choices[0].clubId : "")}
      />
    );
  }

  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <ScreenTitle backTo="/manage" close>
        Create an event
      </ScreenTitle>
      <div className="mt-6">
        {waiting ? (
          <p className="text-haze-200">Loading your clubs…</p>
        ) : failed ? (
          <EmptyState title="Your clubs didn't load" body="The server didn't answer. Refresh to try again." />
        ) : (
          // Said up front rather than as a refusal after the form is filled in.
          <EmptyState
            title="You don't run a club yet"
            body="Events belong to a club. Start a page for yours, or ask the people who run it to invite you."
            action={<Button href="/create-club">Start a club page</Button>}
          />
        )}
      </div>
    </Page>
  );
}
