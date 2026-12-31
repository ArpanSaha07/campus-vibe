"use client";

import { useState } from "react";
import ClubRoleBadge from "@/app/components/manage/ClubRoleBadge";
import Button from "@/app/components/ui/Button";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { parseApiError } from "@/app/lib/auth-errors";
import { removeClubAdmin } from "@/app/lib/club-admin-requests";
import type { ClubAdmin } from "@/app/types";

/**
 * One person on the team, or one invited to it: the owner's question is who is
 * on the team, and an invitation nobody answered yet is part of the answer.
 */
export default function TeamMember({
  member,
  clubId,
  isYou,
  removable,
  onRemoved,
}: {
  member: ClubAdmin;
  clubId: string;
  isYou: boolean;
  removable: boolean;
  onRemoved: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");

  const invited = member.status === "PENDING";
  // No name until somebody with that address has an account.
  const name = member.userName ?? member.invitedEmail ?? "Invited";

  async function remove() {
    setRemoving(true);
    setError("");
    try {
      await removeClubAdmin(clubId, member.assignmentId);
    } catch (err) {
      setError(parseApiError(err, "That did not go through. Try again."));
      setRemoving(false);
      return;
    }
    await onRemoved();
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3 lg:gap-[18px]">
      <InitialsTile name={name} className="h-12 w-12 text-sm lg:h-[52px] lg:w-[52px] lg:text-base" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold [overflow-wrap:anywhere] lg:text-[17px]">
          {name}
          {isYou && " (you)"}
        </p>
        {member.userName && (
          <p className="truncate text-[15px] text-haze-200 max-lg:hidden">{member.userEmail}</p>
        )}
        <p className="text-[15px] text-haze-200 lg:hidden">
          {invited ? "Invited, not in yet" : member.role === "CLUB_OWNER" ? "Owner" : "Admin"}
        </p>
      </div>
      <span className="hidden lg:inline-flex">
        {invited ? (
          <span className="inline-flex min-h-[30px] items-center rounded-lg px-[11px] text-sm font-semibold ring-[1.5px] ring-night-400 ring-inset">
            Invited
          </span>
        ) : (
          <ClubRoleBadge role={member.role} />
        )}
      </span>
      {removable ? (
        <Button
          tone="ghost"
          size="sm"
          // Taking an invitation back costs nobody anything, so it does not ask.
          onClick={invited ? remove : () => setAsking(true)}
          disabled={removing || asking}
          aria-label={invited ? `Cancel the invitation for ${name}` : `Remove ${name}`}
          className="px-3.5! text-[15px]! lg:w-[132px]"
        >
          {invited ? (
            <span>
              Cancel<span className="max-lg:hidden"> invite</span>
            </span>
          ) : (
            "Remove"
          )}
        </Button>
      ) : (
        <span className="hidden w-[132px] lg:block" />
      )}

      {asking && (
        <div className="flex w-full flex-wrap items-center gap-3 rounded-control bg-night-700 p-4">
          <p role="alert" className="flex-1 basis-[240px] font-semibold lg:text-[17px]">
            Remove {name}? They lose access right away.
          </p>
          <div className="flex gap-2 max-lg:w-full">
            <Button
              tone="danger"
              size="sm"
              onClick={remove}
              disabled={removing}
              className="max-lg:flex-1"
            >
              {removing ? "Removing…" : "Yes, remove"}
            </Button>
            <Button
              tone="white"
              size="sm"
              onClick={() => setAsking(false)}
              disabled={removing}
              className="max-lg:flex-1"
            >
              Keep them
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="w-full text-neon-red">
          {error}
        </p>
      )}
    </li>
  );
}
