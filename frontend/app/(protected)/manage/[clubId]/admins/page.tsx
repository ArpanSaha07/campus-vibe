"use client";

import { use, useCallback, useEffect, useState } from "react";
import HandOver from "@/app/components/manage/HandOver";
import InviteAdmin from "@/app/components/manage/InviteAdmin";
import TeamMember from "@/app/components/manage/TeamMember";
import EmptyState from "@/app/components/ui/EmptyState";
import SectionTitle from "@/app/components/ui/SectionTitle";
import { useAuth } from "@/app/lib/auth-context";
import { getPendingOwnershipTransfer, listClubAdmins } from "@/app/lib/club-admin-requests";
import { useManageClub } from "@/app/lib/manage-club-context";
import type { ClubAdmin, OwnershipTransfer } from "@/app/types";

/**
 * Who runs the club. The owner invites and removes people and can hand the club
 * over; an admin sees the same list (§3.2) and is told who may change it.
 *
 * What is drawn is a convenience, never the boundary: the server checks every
 * one of these actions again.
 */
export default function ClubTeamPage({ params }: { params: Promise<{ clubId: string }> }) {
  const { clubId } = use(params);
  const { user } = useAuth();
  const { club, role, viaPlatformAdmin } = useManageClub();
  // The server gives a platform admin the owner's powers, so they see them too.
  const mayChange = role === "CLUB_OWNER" || viaPlatformAdmin;

  const [team, setTeam] = useState<ClubAdmin[] | null>(null);
  const [handover, setHandover] = useState<OwnershipTransfer | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      // Together, because removing an admin can cancel a handover and accepting
      // one rewrites the team: one stale half would contradict the other.
      const [people, pending] = await Promise.all([
        listClubAdmins(clubId),
        getPendingOwnershipTransfer(clubId),
      ]);
      setTeam(people);
      setHandover(pending);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [clubId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) {
    return (
      <EmptyState
        title="The team didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {mayChange ? (
        <InviteAdmin clubId={clubId} onInvited={load} />
      ) : (
        <p className="text-haze-200 lg:text-lg">
          You can edit the club page and its events. Only the owner can change the team.
        </p>
      )}
      {viaPlatformAdmin && (
        <p className="text-haze-200">
          You are not on this team. What you do here shows in the club&apos;s activity under your
          name.
        </p>
      )}

      <section className="rounded-card bg-night-800 p-[18px] lg:p-7">
        <SectionTitle size="md">The team</SectionTitle>
        {team === null ? (
          <p role="status" className="mt-3 text-haze-200">
            Loading the team…
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-night-500">
            {team.map((member) => (
              <TeamMember
                key={member.assignmentId}
                member={member}
                clubId={clubId}
                isYou={member.userId !== null && member.userId === user?.id}
                removable={mayChange && member.role !== "CLUB_OWNER"}
                onRemoved={load}
              />
            ))}
          </ul>
        )}
      </section>

      {mayChange && team !== null && (
        <HandOver
          clubId={clubId}
          clubName={club.clubName}
          team={team}
          pending={handover}
          asOwner={role === "CLUB_OWNER"}
          onChanged={load}
        />
      )}
    </div>
  );
}
