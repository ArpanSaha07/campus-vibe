"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useManageClub } from "@/app/lib/manage-club-context";
import { listClubAdmins, setClubOfficialEmail } from "@/app/lib/club-admin-requests";
import { useAuth } from "@/app/lib/auth-context";
import { isAdmin } from "@/app/lib/user";
import { listEventsByClub } from "@/app/lib/event";
import type { EventInstance, ManagedClub } from "@/app/types";
import SectionTitle from "@/app/components/ui/SectionTitle";
import StatTile from "@/app/components/ui/StatTile";
import EmptyState from "@/app/components/ui/EmptyState";
import Button from "@/app/components/ui/Button";
import DeleteClub from "@/app/components/admin/DeleteClub";
import EventGrid from "@/app/components/event/EventGrid";
import { inputClasses } from "@/app/components/ui/FormField";
import { hasEnded } from "@/app/lib/event-time";

/**
 * Club overview: the three numbers that answer "how is the club doing", and
 * the next few events.
 *
 * Deliberately no analytics beyond counts. Anything richer needs data the
 * backend does not collect yet, and a tile showing a plausible-looking number
 * nobody computed is worse than no tile.
 */
export default function ClubOverviewPage({
  params,
}: {
  params: Promise<{ clubId: string }>;
}) {
  const { clubId } = use(params);
  // From the layout, which already resolved it — including for a platform admin
  // who holds no assignment here and so appears in no managed-clubs list.
  const { club } = useManageClub();
  const { user } = useAuth();
  const router = useRouter();

  const [events, setEvents] = useState<EventInstance[] | null>(null);
  const [adminCount, setAdminCount] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // Both calls are club-scoped, so this page costs two requests regardless of
    // how many events the club has — the old dashboard fetched every event on
    // the platform and filtered in the browser.
    Promise.all([listEventsByClub(clubId), listClubAdmins(clubId)])
      .then(([clubEvents, admins]) => {
        if (cancelled) return;
        setEvents(clubEvents);
        setAdminCount(admins.length);
      })
      .catch(() => {
        if (cancelled) return;
        setEvents([]);
        setLoadFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [clubId]);

  const now = new Date();
  // Still attendable means not yet ended, so a running event counts (V35).
  const upcoming = events?.filter((event) => !hasEnded(event, now)) ?? [];
  const nextUp = [...upcoming].sort(
    (a, b) => a.dateTime.getTime() - b.dateTime.getTime(),
  );

  return (
    <div className="space-y-10">
      <section>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:gap-5">
          <StatTile
            label="Followers"
            value={club.followers}
            hint="Students following this club"
          />
          <StatTile
            label="Upcoming events"
            value={events === null ? "…" : upcoming.length}
            hint="Still to happen"
          />
          <StatTile
            label="Team"
            value={adminCount === null ? "…" : adminCount}
            hint="Owner and admins"
          />
        </div>

        {loadFailed && (
          <p className="mt-4 text-sm text-neon-red">
            Some of this club&apos;s data didn&apos;t load. Refresh to try again.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-5">
        <SectionTitle size="md" subtitle="The events your followers are about to see." moreHref={`/manage/${clubId}/events`} moreLabel="All events">
Next up
</SectionTitle>

        {events === null && (
          <p className="text-sm text-haze-200">Loading events…</p>
        )}

        {events !== null && nextUp.length === 0 && (
          <EmptyState
            title="Nothing on the calendar"
            body="No events yet — be the first to host one. Your followers get notified as soon as you publish."
            action={<Button href="/create-event">Create event</Button>}
          />
        )}

        {nextUp.length > 0 && (
          <EventGrid events={nextUp.slice(0, 3)} />
        )}
      </section>

      <OfficialEmailPanel clubId={clubId} club={club} />

      {isAdmin(user) && (
        <section className="rounded-card bg-night-800 p-6">
          <SectionTitle size="md">Delete this club</SectionTitle>
          <p className="mt-2 mb-4 text-haze-200">
            Only the CampusVibe team sees this. It removes the club and all its events for good.
          </p>
          <DeleteClub
            clubId={clubId}
            name={club.clubName}
            followers={club.followers}
            onDeleted={() => router.replace("/admin")}
          />
        </section>
      )}
    </div>
  );
}

/**
 * The club's official email, and — for a platform admin — the field that writes
 * it.
 *
 * <p>Read-only for everyone else, and that is the design rather than a
 * limitation: the address is the club's recovery channel, so whoever currently
 * runs the club must not be able to point it somewhere they control. The
 * backend enforces it with `hasRole('ADMIN')`; this only decides what to draw.
 *
 * <p>Saving always leaves the address unverified. That is not a bug in this
 * panel — verified means somebody opened the club inbox and redeemed a link
 * sent to it, which no administrative write can stand in for (ADR-006). The
 * round trip ships with SES; until then every club reads as unverified, which
 * is true.
 */
function OfficialEmailPanel({ clubId, club }: { clubId: string; club: ManagedClub }) {
  const { user } = useAuth();
  const platformAdmin = isAdmin(user);

  // Seeded from the club the layout resolved, then owned locally: the context
  // holds one immutable club and has no setter, so without this the panel would
  // go on showing the old address until a reload.
  const [officialEmail, setOfficialEmail] = useState(club?.officialEmail ?? null);
  const [verified, setVerified] = useState(club?.officialEmailVerified ?? false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(club?.officialEmail ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setError("");
    setSaving(true);
    try {
      const trimmed = draft.trim();
      const updated = await setClubOfficialEmail(clubId, trimmed === "" ? null : trimmed);
      setOfficialEmail(updated.officialEmail);
      setVerified(updated.officialEmailVerified);
      setEditing(false);
    } catch {
      setError("That didn't save. Check the address and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-card bg-night-800 p-6">
      <div className="flex items-start justify-between gap-4">
        <SectionTitle size="md">Official club email</SectionTitle>
        {platformAdmin && !editing && (
          <Button
            tone="ghost"
            onClick={() => {
              setDraft(officialEmail ?? "");
              setEditing(true);
            }}
          >
            {officialEmail ? "Change" : "Set"}
          </Button>
        )}
      </div>

      {editing ? (
        <div className="mt-4">
          <label htmlFor="officialEmail" className="mb-2 block text-base font-semibold">
            Address
          </label>
          <input
            id="officialEmail"
            type="email"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={saving}
            placeholder="robotics@campus.com"
            className={inputClasses}
          />
          <p className="mt-2 text-sm text-haze-200">
            Leave it empty to clear the address. Saving always marks it unverified — the
            club has to confirm it from that inbox, which is what makes it trustworthy.
          </p>
          {error && <p className="mt-2 text-sm text-neon-red">{error}</p>}
          <div className="mt-3 flex gap-2">
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button
              tone="ghost"
              onClick={() => {
                setEditing(false);
                setError("");
              }}
              disabled={saving}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : officialEmail ? (
        <>
          <p className="mt-2 text-base font-semibold break-all">{officialEmail}</p>
          <p className="mt-2 text-sm text-haze-200">
            {verified
              ? "Verified. Security notices about your club go here."
              : "Not verified yet, so it can't be used to confirm admin changes."}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-haze-200">
          Not set yet. This is your club&apos;s own address — the one that stays with the
          club as execs change — and it&apos;s where security notices go.
        </p>
      )}

      {!platformAdmin && (
        <p className="mt-3 text-sm text-haze-200">
          Only the CampusVibe team can set or change this, so it stays a reliable way to
          recover the club. Email us to have it updated.
        </p>
      )}
    </section>
  );
}
