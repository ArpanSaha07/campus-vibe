"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import Link from "next/link";
import DeletePrompt from "@/app/components/manage/DeletePrompt";
import Button from "@/app/components/ui/Button";
import { parseApiError } from "@/app/lib/auth-errors";
import { deleteEventDraft } from "@/app/lib/event-drafts";
import { eventWhen } from "@/app/lib/event-text";
import { pastDay } from "@/app/lib/event-zone";
import type { EventDraft } from "@/app/types";

/** An event the club is still working on. Publishing is in the form, beside what is missing. */
export default function DraftRow({ draft, onDeleted }: { draft: EventDraft; onDeleted: () => void }) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const { fields } = draft;
  const title = fields.title?.trim() || "Untitled event";
  const href = `/manage/${draft.clubId}/events/drafts/${draft.id}/edit`;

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
          {fields.dateTime ? eventWhen({ dateTime: new Date(fields.dateTime) }) : "No date yet"}
        </p>
        <h3 className="font-display text-base leading-tight font-bold lg:text-[26px]">
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            <span className="line-clamp-2 break-words">{title}</span>
          </Link>
        </h3>
        <p className="text-sm text-haze-200 lg:text-[17px]">
          Last changed: {pastDay(new Date(draft.updatedAt))}
        </p>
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
