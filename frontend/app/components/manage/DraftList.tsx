import DraftRow from "@/app/components/manage/DraftRow";
import EmptyState from "@/app/components/ui/EmptyState";
import type { EventDraft } from "@/app/types";

/** The Drafts tab: one club's on its dashboard, or those of every club you run. */
export default function DraftList({
  drafts,
  failed,
  emptyBody,
  hrefOf,
  clubNameOf,
  onDeleted,
}: {
  /** Null while loading. */
  drafts: EventDraft[] | null;
  failed: boolean;
  emptyBody: string;
  hrefOf?: (draft: EventDraft) => string;
  /** Where the list holds more than one club's. */
  clubNameOf?: (draft: EventDraft) => string | undefined;
  onDeleted: (id: number) => void;
}) {
  if (failed) {
    return (
      <EmptyState
        title="Drafts didn't load"
        body="The server didn't answer. Refresh to try again."
      />
    );
  }
  if (drafts === null) {
    return (
      <p role="status" className="text-haze-200">
        Loading drafts…
      </p>
    );
  }
  if (drafts.length === 0) return <EmptyState title="No drafts" body={emptyBody} />;
  return (
    <ul className="flex flex-col gap-2">
      {drafts.map((draft) => (
        <li key={draft.id}>
          <DraftRow
            draft={draft}
            href={hrefOf?.(draft)}
            clubName={clubNameOf?.(draft)}
            onDeleted={() => onDeleted(draft.id)}
          />
        </li>
      ))}
    </ul>
  );
}
