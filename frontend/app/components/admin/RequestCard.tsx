"use client";

import { useState } from "react";
import ProposalPictures from "@/app/components/admin/ProposalPictures";
import Button from "@/app/components/ui/Button";
import Chip from "@/app/components/ui/Chip";
import InitialsTile from "@/app/components/ui/InitialsTile";
import { useClubCategories } from "@/app/hooks/useClubCategories";
import { useInterestCatalogue } from "@/app/hooks/useInterestCatalogue";
import { parseSocialLinks } from "@/app/lib/adapters";
import { parseApiError } from "@/app/lib/auth-errors";
import { formatEventDay, pastDay } from "@/app/lib/event-zone";
import { normaliseWebLink } from "@/app/lib/links";
import type { ClubAdminRequest, ClubCreationRequest } from "@/app/types";

/**
 * Something waiting for a platform admin. The two kinds queue together, but they
 * stay apart underneath: a claim gives an owner to a club that has none, a
 * proposal has to create the club first. `id` is only unique within a kind.
 */
export type PendingRequest =
  | { kind: "claim"; id: number; at: string; request: ClubAdminRequest }
  | { kind: "proposal"; id: number; at: string; request: ClubCreationRequest };

export default function RequestCard({
  pending,
  onReview,
}: {
  pending: PendingRequest;
  /** Rejects when the server refuses. The card shows why. */
  onReview: (action: "approve" | "reject") => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { request } = pending;
  const isNew = pending.kind === "proposal";
  const name = pending.kind === "proposal" ? pending.request.name : pending.request.clubName;
  const day = pastDay(new Date(pending.at));

  async function review(action: "approve" | "reject") {
    setBusy(true);
    setError("");
    try {
      await onReview(action);
    } catch (err) {
      // An approval is refused when the address was taken while it waited. The
      // server says so, and the way on is to turn this one down.
      setError(parseApiError(err, "That did not go through. Refresh and try again."));
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-4 rounded-card bg-night-800 p-4 lg:flex-row lg:items-center lg:gap-6 lg:p-6">
      <div className="flex min-w-0 flex-1 items-start gap-3.5 lg:gap-5">
        <InitialsTile name={name} className="h-14 w-14 text-base lg:h-[76px] lg:w-[76px] lg:text-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="font-display text-lg leading-tight font-bold [overflow-wrap:anywhere] lg:text-[22px]">
              {name}
            </h3>
            <span
              className={`inline-flex min-h-[30px] items-center rounded-lg px-[11px] text-sm font-bold text-night-900 ${
                isNew ? "bg-neon-lavender" : "bg-neon-cyan"
              }`}
            >
              {isNew ? "New club" : "Ownership claim"}
            </span>
          </div>
          <p className="mt-1 text-haze-200 [overflow-wrap:anywhere]">
            From {request.userName}, {day === "Today" || day === "Yesterday" ? day.toLowerCase() : formatEventDay(new Date(pending.at))}
            <span className="block text-[15px]">{request.userEmail}</span>
          </p>
          {pending.kind === "proposal" && <Proposal request={pending.request} />}
          {request.message && (
            <p className="mt-2.5 text-haze-100 [overflow-wrap:anywhere] lg:text-[17px]">
              &ldquo;{request.message}&rdquo;
            </p>
          )}
          {pending.kind === "proposal" && <ProposalPictures request={pending.request} />}
        </div>
      </div>

      <div className="flex-none lg:max-w-[380px]">
        {asking && (
          <p role="alert" className="mb-3 font-semibold lg:text-[17px]">
            Turn down this {isNew ? "club" : "claim"}?
          </p>
        )}
        {/* Further apart than usual, so the wrong one is hard to hit. */}
        <div className="flex gap-3 lg:gap-7">
          {asking ? (
            <>
              <Button
                tone="danger"
                onClick={() => review("reject")}
                disabled={busy}
                className="max-lg:flex-1"
              >
                {busy ? "Rejecting…" : isNew ? "Reject club" : "Reject claim"}
              </Button>
              <Button
                tone="white"
                onClick={() => setAsking(false)}
                disabled={busy}
                className="max-lg:flex-1"
              >
                Keep it
              </Button>
            </>
          ) : (
            <>
              <Button
                tone="white"
                onClick={() => review("approve")}
                disabled={busy}
                aria-label={`Approve ${name}`}
                className="max-lg:flex-1"
              >
                {busy ? "Approving…" : "Approve"}
              </Button>
              <Button
                tone="ghost"
                onClick={() => setAsking(true)}
                disabled={busy}
                aria-label={`Reject ${name}`}
                className="text-neon-red! max-lg:flex-1"
              >
                Reject
              </Button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-3 text-neon-red">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}

/** What the club would be, and the proof that it is real. */
function Proposal({ request }: { request: ClubCreationRequest }) {
  const { categories } = useClubCategories();
  const { interests } = useInterestCatalogue();
  const labelOf = (list: { slug: string; label: string }[] | null, slug: string) =>
    list?.find((entry) => entry.slug === slug)?.label ?? slug;
  const tags = [
    ...(request.category ? [labelOf(categories, request.category)] : []),
    ...request.interests.map((slug) => labelOf(interests, slug)),
  ];

  return (
    <>
      {request.description && (
        <p className="mt-2.5 text-haze-100 [overflow-wrap:anywhere] lg:text-[17px]">
          {request.description}
        </p>
      )}
      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Chip key={tag}>{tag}</Chip>
          ))}
        </div>
      )}
      <ContactLinks socialLinks={request.socialLinks} />
      <p className="mt-2 text-[15px] text-haze-200 [overflow-wrap:anywhere]">
        Its address will be /clubs/{request.proposedSlug}
      </p>
      {request.featured && (
        <p className="mt-2 font-semibold text-neon-yellow">Asked to be promoted</p>
      )}
    </>
  );
}

/**
 * Each link goes through `normaliseWebLink` again, although the server refused
 * anything that is not http(s): a row from before that rule would still land in
 * an href. The email is text, because nobody mails it from here.
 */
function ContactLinks({ socialLinks }: { socialLinks: string | null }) {
  const links = parseSocialLinks(socialLinks);
  const web = (
    [
      ["Website", links.website],
      ["Instagram", links.instagram],
      ["Facebook", links.facebook],
      ["LinkedIn", links.linkedin],
      ["Linktree", links.linktree],
    ] as const
  ).flatMap(([label, link]) => {
    const href = normaliseWebLink(link);
    return href ? [{ label, href }] : [];
  });
  if (!links.email && web.length === 0) return null;

  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-4">
      {links.email && (
        <span className="text-haze-200 [overflow-wrap:anywhere]">{links.email}</span>
      )}
      {web.map(({ label, href }) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center font-semibold text-neon-lavender hover:text-white"
        >
          {label}
        </a>
      ))}
    </p>
  );
}
