"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import DeletePrompt from "@/app/components/manage/DeletePrompt";
import Button from "@/app/components/ui/Button";
import { parseApiError } from "@/app/lib/auth-errors";
import { deleteEventDraft } from "@/app/lib/event-drafts";
import { eventWhen } from "@/app/lib/event-text";
import { formatEventDay, fromEventInputValue, pastDay } from "@/app/lib/event-zone";
import type { EventDraft } from "@/app/types";

function whenOf({ dateTime, startDay }: EventDraft["fields"]): string {
  if (dateTime) return eventWhen({ dateTime: new Date(dateTime) });
  const noon = startDay && fromEventInputValue(`${startDay}T12:00`);
  return noon ? `${formatEventDay(noon)}, no time yet` : "No date yet";
}

/**
 * An event the club is still working on. Publishing is in the form, beside what
 * is missing. One from Instagram says so, and what to check.
 */
export default function DraftRow({
  draft,
  href = `/manage/${draft.clubId}/events/drafts/${draft.id}/edit`,
  clubName,
  onDeleted,
}: {
  draft: EventDraft;
  href?: string;
  /** Where the list holds more than one club's. */
  clubName?: string;
  onDeleted: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const { fields } = draft;
  const title = fields.title?.trim() || "Untitled event";

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await deleteEventDraft(draft.id);
    } catch (err) {
      setError(parseApiError(err, "The draft was not deleted. Try again."));
      setDeleting(false);
      return;
    }
    onDeleted();
  }

  return (
    <article className="relative flex flex-wrap items-center gap-3.5 rounded-card bg-night-800 p-4 transition-colors hover:bg-night-700 lg:gap-6 lg:p-6">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-0.5 lg:gap-1.5">
        <p className="text-sm font-semibold text-neon-yellow lg:text-[17px]">
          {whenOf(fields)}
        </p>
        <h3 className="font-display text-base leading-tight font-bold lg:text-[26px]">
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            <span className="line-clamp-2 break-words">{title}</span>
          </Link>
        </h3>
        <p className="text-sm text-haze-200 lg:text-[17px]">
          {draft.importedFrom ? (
            <span className="[overflow-wrap:anywhere]">
              From @{draft.importedFrom} on Instagram{clubName && `, for ${clubName}`}
            </span>
          ) : (
            `${clubName ? `For ${clubName}. ` : ""}Last changed: ${pastDay(new Date(draft.updatedAt))}`
          )}
        </p>
        {draft.reviewReasons.length > 0 && (
          <ul
            aria-label="What to check"
            className="mt-1 list-disc pl-5 text-sm text-haze-100 [overflow-wrap:anywhere] lg:text-base"
          >
            {draft.reviewReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="relative z-10 flex flex-none gap-2 max-lg:w-full">
        {asking ? (
          <DeletePrompt
            title={title}
            question="Delete this draft for good?"
            error={error}
            choices={[{ label: "Yes, delete", onChoose: remove }]}
            deleting={deleting}
            onKeep={() => setAsking(false)}
          />
        ) : (
          <>
            <Button tone="ghost" href={href} aria-label={`Finish ${title}`} className="max-lg:flex-1">
              <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
              Finish it
            </Button>
            <Button
              tone="ghost"
              onClick={() => setAsking(true)}
              aria-label={`Delete ${title}`}
              className="text-neon-red! max-lg:flex-1"
            >
              Delete
            </Button>
          </>
        )}
      </div>
    </article>
  );
}
