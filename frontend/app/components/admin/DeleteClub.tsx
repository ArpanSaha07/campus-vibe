"use client";

import { useEffect, useState } from "react";
import Button from "@/app/components/ui/Button";
import Sheet from "@/app/components/ui/Sheet";
import { revalidateClubs, revalidateEvents } from "@/app/lib/actions/revalidate";
import { parseApiError } from "@/app/lib/auth-errors";
import { listEventsByClub } from "@/app/lib/event";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { deleteClub } from "@/app/lib/services/clubService";

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * Deletes a club for good, after asking once. For platform admins only: the
 * caller decides whether to draw it, and the server refuses anyone else.
 */
export default function DeleteClub({
  clubId,
  name,
  followers,
  size,
  onDeleted,
}: {
  clubId: string;
  name: string;
  followers: number;
  size?: "sm";
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);

  return (
    <>
      <Button tone="danger" size={size} onClick={() => setAsking(true)} aria-label={`Delete ${name}`}>
        {size === "sm" ? "Delete" : "Delete club"}
      </Button>
      {asking && (
        <ConfirmDelete
          clubId={clubId}
          name={name}
          followers={followers}
          onClose={() => setAsking(false)}
          onDeleted={onDeleted}
        />
      )}
    </>
  );
}

function ConfirmDelete({
  clubId,
  name,
  followers,
  onClose,
  onDeleted,
}: {
  clubId: string;
  name: string;
  followers: number;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { refresh } = useManagedClubs();
  // Null while loading, and if it never loads: the sentence works without it.
  const [events, setEvents] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    listEventsByClub(clubId)
      .then((list) => !cancelled && setEvents(list.length))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      await deleteClub(clubId);
    } catch (err) {
      setError(parseApiError(err, `${name} was not deleted. Check your connection and try again.`));
      setDeleting(false);
      return;
    }
    // After the delete, never inside its try (BUG-045): a failure here is a
    // stale list for five minutes, not a club that still exists.
    try {
      await Promise.all([revalidateClubs(), revalidateEvents()]);
    } catch {}
    refresh();
    onDeleted();
  }

  return (
    <Sheet title={`Delete ${name}?`} onClose={() => !deleting && onClose()}>
      <p className="text-haze-100">
        This deletes the club page,{" "}
        {events === null ? "all its events" : count(events, "event")} and everyone&apos;s saved spots.{" "}
        {followers > 0 && `${count(followers, "student")} will stop following it. `}
        Its Instagram account is no longer imported, and its owner and admins get an email.
      </p>
      <p className="font-semibold">It can&apos;t be undone.</p>
      {error && (
        <p role="alert" className="font-semibold text-neon-red">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-2 lg:flex-row-reverse lg:justify-end">
        <Button tone="ghost" onClick={onClose} disabled={deleting}>
          Keep it
        </Button>
        <Button tone="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete club"}
        </Button>
      </div>
    </Sheet>
  );
}
