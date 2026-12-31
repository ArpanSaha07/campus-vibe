"use client";

import { useState } from "react";
import Button from "@/app/components/ui/Button";
import InitialsTile from "@/app/components/ui/InitialsTile";
import SectionTitle from "@/app/components/ui/SectionTitle";
import Sheet from "@/app/components/ui/Sheet";
import { parseApiError } from "@/app/lib/auth-errors";
import { cancelOwnershipTransfer, offerOwnership } from "@/app/lib/club-admin-requests";
import type { ClubAdmin, OutgoingOwner, OwnershipTransfer } from "@/app/types";

/** Only somebody already on the team can take over, which the server checks too. */
const successors = (team: ClubAdmin[]) =>
  team.filter(
    ({ role, status, userId }) => role === "CLUB_ADMIN" && status === "ACTIVE" && userId !== null,
  );

/**
 * Handing the club to somebody else: the one thing here the owner cannot undo,
 * so it sits last, asks in a dialog, and changes nothing until they accept.
 */
export default function HandOver({
  clubId,
  clubName,
  team,
  pending,
  asOwner,
  onChanged,
}: {
  clubId: string;
  clubName: string;
  team: ClubAdmin[];
  pending: OwnershipTransfer | null;
  /** False for a platform admin acting for the owner, who is somebody else. */
  asOwner: boolean;
  onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const candidates = successors(team);

  async function withdraw() {
    setBusy(true);
    setError("");
    try {
      await cancelOwnershipTransfer(clubId);
      await onChanged();
    } catch (err) {
      setError(parseApiError(err, "That did not go through. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={`flex flex-col gap-4 rounded-card bg-night-800 p-[18px] lg:flex-row lg:items-center lg:gap-6 lg:p-7 ${
        pending ? "ring-[3px] ring-neon-yellow ring-inset" : ""
      }`}
    >
      <div className="flex-1">
        <SectionTitle size="md">
          {pending ? `Waiting for ${pending.toUserName}` : "Hand over the club"}
        </SectionTitle>
        <p className="mt-1.5 text-haze-200 lg:text-[17px]">
          {pending
            ? `${asOwner ? "You stay the owner" : "Nothing changes"} until they accept.`
            : candidates.length > 0
              ? "Graduating? Make someone else the owner. A club always has one."
              : "Only an admin on the team can take over, so invite someone first."}
        </p>
        {error && (
          <p role="alert" className="mt-1.5 text-neon-red">
            {error}
          </p>
        )}
      </div>
      {pending ? (
        <Button tone="ghost" onClick={withdraw} disabled={busy}>
          Take it back
        </Button>
      ) : (
        candidates.length > 0 && (
          <Button tone="ghost" onClick={() => setOpen(true)}>
            Hand over
          </Button>
        )
      )}
      {open && (
        <HandOverDialog
          clubId={clubId}
          clubName={clubName}
          candidates={candidates}
          asOwner={asOwner}
          onClose={() => setOpen(false)}
          onAsked={onChanged}
        />
      )}
    </section>
  );
}

const OUTCOMES: { value: OutgoingOwner; label: string; means: string }[] = [
  { value: "CLUB_ADMIN", label: "Stay as admin", means: "Keep helping out" },
  { value: "REVOKED", label: "Leave the team", means: "No more access" },
];

const choiceClasses =
  "field-shell relative flex cursor-pointer rounded-control bg-night-600 px-3.5 hover:bg-night-500 has-checked:ring-[3px] has-checked:ring-neon-yellow has-checked:ring-inset";

function HandOverDialog({
  clubId,
  clubName,
  candidates,
  asOwner,
  onClose,
  onAsked,
}: {
  clubId: string;
  clubName: string;
  candidates: ClubAdmin[];
  asOwner: boolean;
  onClose: () => void;
  onAsked: () => Promise<void>;
}) {
  const [to, setTo] = useState(candidates[0]);
  const [outcome, setOutcome] = useState<OutgoingOwner>("CLUB_ADMIN");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setBusy(true);
    setError("");
    try {
      await offerOwnership(clubId, to.userId!, outcome);
    } catch (err) {
      setError(parseApiError(err, "That did not go through. Try again."));
      setBusy(false);
      return;
    }
    onClose();
    await onAsked();
  }

  return (
    <Sheet title={`Hand over ${clubName}`} onClose={() => !busy && onClose()}>
      <fieldset>
        <legend className="text-[17px] font-semibold">Who takes over?</legend>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {candidates.map((person) => (
            <label
              key={person.assignmentId}
              className={`${choiceClasses} min-h-16 items-center gap-3.5 py-2 text-[17px] font-semibold`}
            >
              <input
                type="radio"
                name="successor"
                className="sr-only"
                checked={person === to}
                onChange={() => setTo(person)}
              />
              <InitialsTile name={person.userName ?? ""} className="h-11 w-11 text-sm" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{person.userName}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-1">
        <legend className="text-[17px] font-semibold">
          {asOwner ? "And you?" : "And the owner now?"}
        </legend>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {OUTCOMES.map(({ value, label, means }) => (
            <label key={value} className={`${choiceClasses} flex-col py-3.5`}>
              <input
                type="radio"
                name="outcome"
                className="sr-only"
                checked={outcome === value}
                onChange={() => setOutcome(value)}
              />
              <span className="text-[17px] leading-tight font-bold">{label}</span>
              <span className="mt-1 text-[15px] text-haze-200">{means}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-haze-200">
        {asOwner ? "You stay the owner" : "Nothing changes"} until they accept.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-neon-red">
          {error}
        </p>
      )}
      <Button size="lg" onClick={ask} disabled={busy}>
        {busy ? "Asking…" : `Ask ${to.userName?.split(" ")[0]} to take over`}
      </Button>
    </Sheet>
  );
}
