"use client";

import { useState, type ReactNode } from "react";
import Button from "@/app/components/ui/Button";
import { closeAccount, closureBlockers } from "@/app/lib/account-closure";
import { parseApiError } from "@/app/lib/auth-errors";
import { leaveClub } from "@/app/lib/club-admin-requests";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import type { ManagedClub, User } from "@/app/types";

const rowClasses =
  "flex flex-wrap items-center justify-between gap-3 rounded-row bg-night-700 py-2.5 pr-2.5 pl-4";
const errorClasses = "mt-3 font-semibold text-neon-red";

/**
 * Closing an account for good, or what has to happen first.
 *
 * Someone who runs something reads that instead of the button: closing would
 * leave a club or the platform with nobody in charge.
 */
export default function CloseAccount({ user }: { user: User }) {
  const { ready, clubs, refresh } = useManagedClubs();
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState("");

  const blockers = closureBlockers(user, clubs);
  const blocked =
    blockers.platform || blockers.owned.length > 0 || blockers.administered.length > 0;

  // On success the browser goes to another page, so there is nothing to reset.
  async function handleClose() {
    setClosing(true);
    setError("");
    try {
      await closeAccount();
    } catch (err) {
      setError(parseApiError(err, "Your account was not closed. Check your connection and try again."));
      setClosing(false);
      // The refusal may be about a club this page did not know of yet.
      refresh();
    }
  }

  return (
    <>
      <p className="mt-2 text-[17px] text-haze-200">
        This deletes your account and everything tied to it: your profile, interests, saved events,
        plans and club follows.
      </p>

      {blocked ? (
        <div className="mt-5 flex flex-col gap-5">
          <p className="text-[17px] font-semibold">Before you can close your account:</p>
          {blockers.platform && <Blocker message={blockers.platform} />}
          {blockers.owned.length > 0 && (
            <Blocker message={blockers.ownedMessage}>
              {blockers.owned.map((club) => (
                <li key={club.clubId} className={rowClasses}>
                  <span className="min-w-0 font-semibold break-words">{club.clubName}</span>
                  <Button
                    tone="ghost"
                    size="sm"
                    href={`/manage/${club.clubId}/admins`}
                    aria-label={`Transfer ${club.clubName}`}
                  >
                    Transfer
                  </Button>
                </li>
              ))}
            </Blocker>
          )}
          {blockers.administered.length > 0 && (
            <Blocker message={blockers.administeredMessage}>
              {blockers.administered.map((club) => (
                <LeaveClubRow key={club.clubId} club={club} onLeft={refresh} />
              ))}
            </Blocker>
          )}
        </div>
      ) : confirming ? (
        <div
          role="group"
          aria-label="Confirm closing your account"
          className="mt-5 rounded-card bg-night-700 p-5 ring-1 ring-neon-red ring-inset"
        >
          <p className="text-[17px] font-semibold">Close your account?</p>
          <p className="mt-1 text-haze-200">It can&apos;t be undone.</p>
          <div className="mt-4 flex flex-col gap-2 lg:flex-row">
            <Button tone="danger" onClick={handleClose} disabled={closing}>
              {closing ? "Closing…" : "Close my account"}
            </Button>
            <Button tone="ghost" onClick={() => setConfirming(false)} disabled={closing}>
              Keep my account
            </Button>
          </div>
        </div>
      ) : (
        <Button
          tone="ghost"
          className="mt-5 text-neon-red"
          disabled={!ready}
          onClick={() => setConfirming(true)}
        >
          Close account
        </Button>
      )}

      {error && (
        <p role="alert" className={errorClasses}>
          {error}
        </p>
      )}
    </>
  );
}

function Blocker({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div>
      <p className="text-[17px]">{message}</p>
      {children && <ul className="mt-2.5 flex flex-col gap-1.5">{children}</ul>}
    </div>
  );
}

/** Asks once, because only the club's owner can let someone back in. */
function LeaveClubRow({ club, onLeft }: { club: ManagedClub; onLeft: () => void }) {
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");

  async function handleLeave() {
    setLeaving(true);
    setError("");
    try {
      await leaveClub(club.clubId);
      onLeft();
    } catch (err) {
      setError(parseApiError(err, `You are still an admin of ${club.clubName}. Try again.`));
      setLeaving(false);
    }
  }

  return (
    <li>
      <div className={rowClasses}>
        <span className="min-w-0 font-semibold break-words">
          {asking ? `Leave ${club.clubName}?` : club.clubName}
        </span>
        {asking ? (
          <span className="flex gap-1.5">
            <Button tone="danger" size="sm" onClick={handleLeave} disabled={leaving}>
              {leaving ? "Leaving…" : "Yes, leave"}
            </Button>
            <Button tone="ghost" size="sm" onClick={() => setAsking(false)} disabled={leaving}>
              Stay
            </Button>
          </span>
        ) : (
          <Button
            tone="ghost"
            size="sm"
            onClick={() => setAsking(true)}
            aria-label={`Leave ${club.clubName}`}
          >
            Leave
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className={errorClasses}>
          {error}
        </p>
      )}
    </li>
  );
}
