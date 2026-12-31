import RequestCard, { type PendingRequest } from "@/app/components/admin/RequestCard";
import EmptyState from "@/app/components/ui/EmptyState";
import SectionTitle from "@/app/components/ui/SectionTitle";

/** Clubs people want to start and clubs people say are theirs, oldest first. */
export default function AdminRequests({
  requests,
  failed,
  onReview,
}: {
  /** Null while loading. */
  requests: PendingRequest[] | null;
  failed: boolean;
  onReview: (pending: PendingRequest, action: "approve" | "reject") => Promise<void>;
}) {
  return (
    <section id="requests" className="flex scroll-mt-6 flex-col gap-3.5 lg:gap-5">
      <SectionTitle>Requests</SectionTitle>
      {failed ? (
        <EmptyState
          title="Requests didn't load"
          body="The server didn't answer. Refresh to try again."
        />
      ) : requests === null ? (
        <p role="status" className="text-haze-200">
          Loading requests…
        </p>
      ) : requests.length === 0 ? (
        <EmptyState
          title="Nobody is waiting"
          body="When someone starts a club page, or asks to run one that has no owner, it lands here."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {requests.map((pending) => (
            <RequestCard
              key={`${pending.kind}-${pending.id}`}
              pending={pending}
              onReview={(action) => onReview(pending, action)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
