"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import Button from "@/app/components/ui/Button";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { parseApiError } from "@/app/lib/auth-errors";
import { titleSize } from "@/app/lib/event-text";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import type { ManagedClub } from "@/app/types";

/** One offer: who makes it, what saying yes means, and the two answers. */
export default function InvitationCard({
  clubName,
  clubLogo,
  from,
  means,
  accept,
  decline,
  takeover = false,
}: {
  clubName: string;
  clubLogo: string | null;
  /** `Priya wants to hand you` */
  from: string;
  means: string[];
  accept: () => Promise<ManagedClub>;
  decline: () => Promise<void>;
  /** The whole club, not a place on its team, so it is drawn heavier. */
  takeover?: boolean;
}) {
  const router = useRouter();
  const { refresh } = useManagedClubs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(yes: boolean) {
    setBusy(true);
    setError(null);
    let club: ManagedClub | void;
    try {
      club = yes ? await accept() : await decline();
    } catch (err) {
      setError(parseApiError(err, "That did not go through. Try again."));
      setBusy(false);
      return;
    }
    // Before navigating: the menu and the dashboard read the same list.
    refresh();
    if (club) router.push(`/manage/${club.clubId}`);
  }

  return (
    <li
      className={`flex flex-col rounded-card bg-night-800 p-4 lg:p-8 ${
        takeover ? "ring-[3px] ring-neon-yellow ring-inset lg:grow-[1.25]" : "lg:grow"
      } lg:basis-96`}
    >
      <div className="flex items-center gap-3.5 lg:gap-5">
        <InitialsTile
          name={clubName}
          image={clubLogo}
          className="h-[60px] w-[60px] text-lg lg:h-[84px] lg:w-[84px] lg:text-2xl"
        />
        <div className="min-w-0">
          <p className="text-haze-200 lg:text-[17px]">{from}</p>
          <h2
            lang="en"
            className={`font-display leading-[1.15] font-bold break-words hyphens-auto ${titleSize(
              clubName,
              "text-xl lg:text-[30px]",
              "text-lg lg:text-2xl",
              "text-base lg:text-xl",
            )}`}
          >
            {clubName}
          </h2>
        </div>
      </div>
      <ul className="mt-4 mb-5 flex flex-col gap-2 lg:mt-6 lg:mb-7 lg:gap-3">
        {means.map((line) => (
          <li key={line} className="flex gap-3 lg:text-[17px]">
            <Check
              className="mt-0.5 h-5 w-5 flex-none text-neon-yellow"
              strokeWidth={2.6}
              aria-hidden="true"
            />
            {line}
          </li>
        ))}
      </ul>
      <div className="mt-auto grid grid-cols-2 gap-2 lg:flex">
        <Button tone={takeover ? "pink" : "white"} onClick={() => answer(true)} disabled={busy}>
          {takeover ? "Become the owner" : "Accept"}
        </Button>
        <Button tone="ghost" onClick={() => answer(false)} disabled={busy}>
          Decline
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-neon-red">
          {error}
        </p>
      )}
    </li>
  );
}
