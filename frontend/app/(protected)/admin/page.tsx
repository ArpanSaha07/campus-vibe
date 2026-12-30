"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/lib/auth-context";
import { isAdmin } from "@/app/lib/user";
import { getAllClubs } from "@/app/lib/club";
import { listEvents } from "@/app/lib/event";
import {
  approveClubAdminRequest,
  listClubAdminRequests,
  rejectClubAdminRequest,
} from "@/app/lib/club-admin-requests";
import {
  approveClubCreationRequest,
  listClubCreationRequests,
  rejectClubCreationRequest,
} from "@/app/lib/club-creation-requests";
import { revalidateClubs } from "@/app/lib/actions/revalidate";
import { parseSocialLinks } from "@/app/lib/adapters";
import { normaliseWebLink } from "@/app/lib/links";
import type { Club, ClubAdminRequest, ClubCreationRequest } from "@/app/types";
import SectionTitle from "@/app/components/ui/SectionTitle";
import StatTile from "@/app/components/ui/StatTile";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import AdminClubs from "@/app/components/admin/AdminClubs";
import ProposalPictures from "@/app/components/admin/ProposalPictures";
import AdminInstagramImport from "@/app/components/admin/AdminInstagramImport";
import PageTitle from "@/app/components/ui/PageTitle";
import Page from "@/app/components/ui/Page";
import Link from "next/link";

/**
 * One row of the merged Pending requests list.
 *
 * The two kinds queue together because that is what a reviewer wants — one list,
 * oldest first — but they stay separate underneath: a claim installs an owner on
 * a club that already exists, a proposal has to create the club first. So the
 * kind decides which endpoint the Approve button calls, and `id` is only unique
 * within a kind.
 */
type PendingRow =
  | { kind: "claim"; id: number; at: string; request: ClubAdminRequest }
  | { kind: "proposal"; id: number; at: string; request: ClubCreationRequest };

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const [clubs, setClubs] = useState<Club[] | null>(null);
  const [clubsFailed, setClubsFailed] = useState(false);
  const [eventCount, setEventCount] = useState<number | null>(null);
  const [rows, setRows] = useState<PendingRow[] | null>(null);
  const [requestsError, setRequestsError] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (loading || !user || !isAdmin(user)) return;
    let cancelled = false;
    getAllClubs()
      .then((all) => !cancelled && setClubs(all))
      .catch(() => !cancelled && setClubsFailed(true));
    listEvents()
      .then((events) => !cancelled && setEventCount(events.length))
      .catch(() => !cancelled && setEventCount(null));
    // Two endpoints, one list. Promise.all rather than sequential so a slow
    // queue does not hold up the other, and allSettled is deliberately not used:
    // a half-loaded review queue that looks complete is worse than an error,
    // because approving from it is a decision made on partial information.
    Promise.all([listClubAdminRequests("PENDING"), listClubCreationRequests("PENDING")])
      .then(([claims, proposals]) => {
        if (cancelled) return;
        const merged: PendingRow[] = [
          ...claims.map((request) => ({
            kind: "claim" as const,
            id: request.id,
            at: request.requestedAt,
            request,
          })),
          ...proposals.map((request) => ({
            kind: "proposal" as const,
            id: request.id,
            at: request.requestedAt,
            request,
          })),
        ];
        merged.sort((a, b) => a.at.localeCompare(b.at));
        setRows(merged);
      })
      .catch(() => {
        if (!cancelled) {
          setRows([]);
          setRequestsError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  async function review(row: PendingRow, action: "approve" | "reject") {
    setActionError("");
    try {
      if (row.kind === "claim") {
        await (action === "approve" ? approveClubAdminRequest : rejectClubAdminRequest)(row.id);
      } else {
        await (action === "approve"
          ? approveClubCreationRequest
          : rejectClubCreationRequest)(row.id);
      }
      // Matched on kind as well as id: the two queues number their rows
      // independently, so claim 3 and proposal 3 both exist.
      setRows((prev) =>
        prev?.filter((r) => !(r.kind === row.kind && r.id === row.id)) ?? null,
      );
      if (action === "approve" && row.kind === "proposal") {
        // Approving created a club. The clubs list is cached for five minutes,
        // so drop it rather than let the new club be missing from /clubs while
        // its owner is being told they have one.
        await revalidateClubs();
        // Caught on its own: the approval worked even if this read does not.
        getAllClubs().then(setClubs).catch(() => {});
      }
    } catch (error) {
      // The backend refuses an approval whose slug was taken while the proposal
      // waited, and says so in a sentence. Showing it beats a generic failure:
      // the reviewer has to reject this one and ask for another name, which
      // they cannot work out from "didn't go through".
      const message =
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "That review didn't go through. Refresh and try again.";
      setActionError(message);
    }
  }

  if (!loading && user && !isAdmin(user)) {
    return (
      <Page width="site">
        <EmptyState
          title="Admins only"
          body="This dashboard manages the whole platform. If you should have access, contact the CampusVibe team."
          action={<Button href="/" tone="ghost">Back to home</Button>}
        />
      </Page>
    );
  }

  return (
    <Page width="site">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <PageTitle>Platform overview</PageTitle>
        <Button href="/create-club">Start a club page</Button>
      </div>

      {/* Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 mt-8 gap-3 lg:gap-5">
        <Link href="/clubs" className="rounded-card transition-colors hover:bg-night-700">
          <StatTile label="Clubs" value={clubs?.length ?? "—"} hint="Active club pages" />
        </Link>
        <Link href="/events" className="rounded-card transition-colors hover:bg-night-700">
          <StatTile label="Events" value={eventCount ?? "—"} hint="All events on the platform" />
        </Link>
        <StatTile
          label="Pending requests"
          value={rows === null ? "…" : rows.length}
          hint="New clubs proposed, and claims on ownerless ones"
        />
      </div>

      {/* Pending requests -- both kinds, one list */}
      <section className="mt-12 flex flex-col gap-5 lg:mt-16">
        <SectionTitle
          size="md"
          subtitle="Approving a proposal creates the club and makes the requester its owner. Approving a claim hands them an existing club that has none."
        >
          Pending requests
        </SectionTitle>

        {actionError && <p className="text-neon-red">{actionError}</p>}

        {rows === null && !requestsError && (
          <p className="text-sm text-haze-200">Loading requests…</p>
        )}

        {requestsError && (
          <EmptyState
            title="Requests didn't load"
            body="The request service didn't respond — it may not be running. Refresh to try again."
          />
        )}

        {rows && rows.length === 0 && !requestsError && (
          <EmptyState
            title="No pending requests"
            body="When somebody proposes a club, or asks to run one that has no owner, it lands here."
          />
        )}

        {rows && rows.length > 0 && (
          <ul className="space-y-4">
            {rows.map((row) => (
              <li
                key={`${row.kind}-${row.id}`}
                className="rounded-card bg-night-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-neon-lavender">
                    {row.kind === "proposal" ? "New club" : "Ownership claim"}
                  </span>
                  <p className="font-semibold text-white mt-1">
                    {row.request.userName}
                    {row.kind === "proposal" ? (
                      <>
                        <span className="text-haze-200 font-normal"> wants to start </span>
                        {row.request.name}
                        <span className="text-haze-200 font-normal">
                          {" "}
                          ({row.request.proposedSlug})
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-haze-200 font-normal"> wants to manage </span>
                        {row.request.clubName}
                      </>
                    )}
                  </p>
                  <p className="text-sm text-haze-200 mt-1">
                    {row.request.userEmail} ·{" "}
                    {new Date(row.at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  {row.kind === "proposal" && row.request.description && (
                    <p className="text-sm text-haze-200 mt-2 line-clamp-2">
                      {row.request.description}
                    </p>
                  )}
                  {row.request.message && (
                    <p className="text-sm text-haze-200 mt-2 line-clamp-2">
                      &ldquo;{row.request.message}&rdquo;
                    </p>
                  )}
                  {row.kind === "proposal" && (
                    <>
                      <ProposalContactLinks socialLinks={row.request.socialLinks} />
                      {row.request.featured && (
                        <p className="mt-2 text-sm font-semibold text-neon-yellow">
                          Asked to be promoted
                        </p>
                      )}
                      <ProposalPictures request={row.request} />
                    </>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button onClick={() => review(row, "approve")}>Approve</Button>
                  <Button onClick={() => review(row, "reject")} tone="ghost">
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AdminClubs
        clubs={clubs}
        failed={clubsFailed}
        onDeleted={(id) => {
          setClubs((prev) => prev?.filter((club) => club.clubId !== id) ?? null);
          listEvents().then((events) => setEventCount(events.length)).catch(() => {});
        }}
      />

      {/* Mounted only once the user is known to be an admin: it calls admin
          endpoints on mount, and the page itself renders while auth loads. */}
      {user && isAdmin(user) && <AdminInstagramImport />}
    </Page>
  );
}

/**
 * A proposal's contact links, on the review row.
 *
 * A reviewer is deciding whether a club is real and whether this person should
 * run it, and a working instagram or a departmental website is the evidence for
 * both — a queue that shows only a slug and a sentence cannot be reviewed.
 *
 * The three links are clickable, and every one goes through `normaliseWebLink`
 * first. The server already refused anything that is not http(s) on the way in,
 * so this is the second of the two checks rather than the only one: a row
 * written before that rule existed would still land in this href.
 *
 * The contact email is deliberately not a `mailto:` — it is shown as text. A
 * reviewer has no reason to mail it from here, and a link that opens a mail
 * client on a misclick is worse than a string they can copy.
 */
function ProposalContactLinks({ socialLinks }: { socialLinks: string | null }) {
  const links = parseSocialLinks(socialLinks);
  const web: [string, string | null][] = [
    ["Website", normaliseWebLink(links.website)],
    ["Instagram", normaliseWebLink(links.instagram)],
    ["Facebook", normaliseWebLink(links.facebook)],
    ["LinkedIn", normaliseWebLink(links.linkedin)],
    ["Linktree", normaliseWebLink(links.linktree)],
  ];
  const shown = web.filter(([, href]) => href !== null);

  if (!links.email && shown.length === 0) return null;

  return (
    <p className="text-sm text-haze-200 mt-2 flex flex-wrap gap-x-3 gap-y-1">
      {links.email && <span>{links.email}</span>}
      {shown.map(([label, href]) => (
        <a
          key={label}
          href={href as string}
          target="_blank"
          rel="noopener noreferrer"
          className="text-neon-lavender font-semibold hover:text-white"
        >
          {label}
        </a>
      ))}
    </p>
  );
}
