"use client";

import { MailOpen } from "lucide-react";
import InvitationCard from "@/app/components/manage/InvitationCard";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import {
  acceptClubInvitation,
  acceptOwnership,
  declineClubInvitation,
  declineOwnership,
} from "@/app/lib/club-admin-requests";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";

/**
 * Invitations waiting on the signed-in person, and clubs being handed to them.
 *
 * The invitation email lands here, outside `/manage`, because its reader may run
 * no club at all. There is no token in the link: the session is the proof, so a
 * forwarded email cannot accept for someone else.
 */
export default function ClubInvitationsPage() {
  const { ready, invitations, ownershipTransfers, invitationsFailed } = useManagedClubs();
  const nothingWaiting = invitations.length === 0 && ownershipTransfers.length === 0;

  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <ScreenTitle backTo="/you">Invitations</ScreenTitle>
      <div className="mt-2 lg:mt-7">
        {!ready ? (
          <p className="text-haze-200">Loading your invitations…</p>
        ) : invitationsFailed ? (
          <EmptyState
            title="Your invitations didn't load"
            body="The server didn't answer. Refresh to try again."
          />
        ) : nothingWaiting ? (
          <EmptyState
            icon={<MailOpen className="h-7 w-7" aria-hidden="true" />}
            title="Nothing waiting"
            body="When someone invites you to help run a club, or hands you one, it shows up here."
            action={<Button href="/clubs">Browse clubs</Button>}
          />
        ) : (
          <ul className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
            {/* Handovers first: being offered a club is the bigger decision. */}
            {ownershipTransfers.map((transfer) => (
              <InvitationCard
                key={`transfer-${transfer.transferId}`}
                takeover
                clubName={transfer.clubName}
                clubLogo={transfer.clubLogo}
                from={`${transfer.fromUserName} wants to hand you`}
                means={[
                  "You run the page and the events",
                  "You choose who else can help",
                  "You stay the owner until you hand it to someone",
                  transfer.outgoingBecomes === "CLUB_ADMIN"
                    ? `${transfer.fromUserName} stays on as an admin`
                    : `${transfer.fromUserName} leaves the team`,
                ]}
                accept={() => acceptOwnership(transfer.transferId)}
                decline={() => declineOwnership(transfer.transferId)}
              />
            ))}
            {invitations.map((invitation) => (
              <InvitationCard
                key={invitation.invitationId}
                clubName={invitation.clubName}
                clubLogo={invitation.clubLogo}
                from={
                  invitation.invitedByName
                    ? `${invitation.invitedByName} invited you to help run`
                    : "You are invited to help run"
                }
                means={["Create and edit events", "Change the club page"]}
                accept={() => acceptClubInvitation(invitation.invitationId)}
                decline={() => declineClubInvitation(invitation.invitationId)}
              />
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
