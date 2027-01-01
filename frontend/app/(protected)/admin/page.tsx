"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import AdminClubs from "@/app/components/admin/AdminClubs";
import AdminImportedDrafts from "@/app/components/admin/AdminImportedDrafts";
import AdminInstagramImport from "@/app/components/admin/AdminInstagramImport";
import AdminRequests from "@/app/components/admin/AdminRequests";
import type { PendingRequest } from "@/app/components/admin/RequestCard";
import Button from "@/app/components/ui/Button";
import EmptyState from "@/app/components/ui/EmptyState";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";
import StatLink from "@/app/components/ui/StatLink";
import Toast from "@/app/components/ui/Toast";
import { revalidateClubs } from "@/app/lib/actions/revalidate";
import { useAuth } from "@/app/lib/auth-context";
import { getAllClubs } from "@/app/lib/club";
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
import { listEvents } from "@/app/lib/event";
import { isAdmin } from "@/app/lib/user";
import type { Club } from "@/app/types";

const REVIEW = {
  claim: { approve: approveClubAdminRequest, reject: rejectClubAdminRequest },
  proposal: { approve: approveClubCreationRequest, reject: rejectClubCreationRequest },
};

/**
 * Both queues or neither: half a review queue that looks complete is worse than
 * an error, because it is approved from as if it were all of it.
 */
async function listRequests(): Promise<PendingRequest[]> {
  const [claims, proposals] = await Promise.all([
    listClubAdminRequests("PENDING"),
    listClubCreationRequests("PENDING"),
  ]);
  return [
    ...claims.map((request) => ({ kind: "claim" as const, id: request.id, at: request.requestedAt, request })),
    ...proposals.map((request) => ({ kind: "proposal" as const, id: request.id, at: request.requestedAt, request })),
  ].sort((a, b) => a.at.localeCompare(b.at));
}

export default function AdminPage() {
  const { user } = useAuth();
  if (!user) return null;
  // Its own component, so nothing asks an admin endpoint before we know.
  if (isAdmin(user)) return <Admin />;
  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <ScreenTitle backTo="/">Admin</ScreenTitle>
      <div className="mt-2 lg:mt-7">
        <EmptyState
          title="Admins only"
          body="This page is for the CampusVibe team. If you should be on it, ask them."
          action={
            <Button href="/" tone="ghost">
              Back to home
            </Button>
          }
        />
      </div>
    </Page>
  );
}

function Admin() {
  const [clubs, setClubs] = useState<Club[] | null>(null);
  const [clubsFailed, setClubsFailed] = useState(false);
  const [eventCount, setEventCount] = useState<number | null>(null);
  const [requests, setRequests] = useState<PendingRequest[] | null>(null);
  const [requestsFailed, setRequestsFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [imports, setImports] = useState(0);
  const countImport = useCallback(() => setImports((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    getAllClubs()
      .then((all) => !cancelled && setClubs(all))
      .catch(() => !cancelled && setClubsFailed(true));
    listEvents()
      .then((events) => !cancelled && setEventCount(events.length))
      .catch(() => {});
    listRequests()
      .then((waiting) => !cancelled && setRequests(waiting))
      .catch(() => !cancelled && setRequestsFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  async function review(pending: PendingRequest, action: "approve" | "reject") {
    await REVIEW[pending.kind][action](pending.id);

    // On kind as well as id: the two queues number their rows independently.
    setRequests(
      (prev) => prev?.filter((r) => r.kind !== pending.kind || r.id !== pending.id) ?? null,
    );
    const name = pending.kind === "proposal" ? pending.request.name : pending.request.clubName;
    setNotice(
      action === "reject"
        ? `You turned down ${name}.`
        : `${pending.request.userName} runs ${name} now.`,
    );

    if (action === "approve" && pending.kind === "proposal") {
      // Past the write, and caught on its own (BUG-045, BUG-047): the club
      // exists even if a list is stale for five minutes.
      try {
        await revalidateClubs();
        setClubs(await getAllClubs());
      } catch {}
    }
  }

  const start = (className: string) => (
    <Button href="/create-club" className={className}>
      <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden="true" />
      Start a club page
    </Button>
  );

  return (
    <Page width="site" className="pt-0! lg:pt-10!">
      <ScreenTitle backTo="/you" action={start("min-h-[50px]! max-lg:hidden")}>
        Admin
      </ScreenTitle>

      <div className="mt-2 grid grid-cols-3 gap-1.5 lg:mt-7 lg:gap-2">
        <StatLink
          value={requests && requests.length}
          label="Requests waiting"
          shortLabel="Waiting"
          hue="yellow"
          href="#requests"
        />
        <StatLink value={clubs && clubs.length} label="Clubs" hue="cyan" href="#clubs" />
        <StatLink value={eventCount} label="Events" hue="lavender" href="/events" />
      </div>
      {start("mt-2.5 min-h-[52px]! w-full lg:hidden")}

      <div className="mt-9 flex flex-col gap-9 lg:mt-14 lg:gap-14">
        <AdminRequests requests={requests} failed={requestsFailed} onReview={review} />
        <AdminImportedDrafts clubs={clubs} imports={imports} />
        <AdminInstagramImport onFinished={countImport} />
        <AdminClubs
          clubs={clubs}
          failed={clubsFailed}
          onDeleted={(club) => {
            setNotice(`${club.name} was deleted.`);
            setClubs((prev) => prev?.filter(({ clubId }) => clubId !== club.clubId) ?? null);
            listEvents()
              .then((events) => setEventCount(events.length))
              .catch(() => {});
          }}
        />
      </div>

      <Toast message={notice || null} tone="success" onDismiss={() => setNotice("")} />
    </Page>
  );
}
