import { RotateCcw } from "lucide-react";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import ActionLine from "@/app/components/planner/ActionLine";
import PickCard from "@/app/components/planner/PickCard";
import TakeAllButton from "@/app/components/planner/TakeAllButton";
import { FOLLOW_UPS } from "@/app/lib/planner";
import type { PlannerMessage, PlannerPick } from "@/app/types";

const pickKey = (pick: PlannerPick) =>
  pick.kind === "event" ? `event-${pick.event.eventId}` : `club-${pick.club.clubId}`;

/**
 * One planner answer: what it says, what it did, what it picked, then ways to
 * change it. An answer's picks are all events or all clubs, never a mix.
 */
export default function AssistantMessage({
  message,
  onFollowUp,
  onRetry,
  followUpsDisabled = false,
}: {
  message: PlannerMessage;
  onFollowUp: (prompt: string) => void;
  /** Offered only on a failed reply that can be sent again. */
  onRetry?: () => void;
  followUpsDisabled?: boolean;
}) {
  const { picks, status, content } = message;
  const actions = message.actions ?? [];
  const kind = picks[0]?.kind;

  return (
    <article aria-label="Planner answer" className="flex flex-col gap-4 lg:gap-5">
      {status === "streaming" && !content ? (
        <p role="status" className="text-lg text-haze-200 motion-safe:animate-pulse lg:text-xl">
          {message.activity ?? "Looking through what's coming up"}
        </p>
      ) : (
        content && (
          <p className="text-lg leading-snug break-words whitespace-pre-wrap lg:text-xl">{content}</p>
        )
      )}

      {actions.length > 0 && (
        <ul aria-label="What the planner did" className="flex flex-col gap-2 text-[17px]">
          {actions.map((action, index) => (
            <ActionLine key={`${action.type}-${action.id}-${index}`} action={action} />
          ))}
        </ul>
      )}

      {kind && (
        <ul
          aria-label={kind === "event" ? "Recommended events" : "Recommended clubs"}
          className={`grid gap-3.5 lg:gap-4 ${kind === "event" && picks.length > 1 ? "lg:grid-cols-2" : ""}`}
        >
          {picks.map((pick, index) => (
            <li key={pickKey(pick)} className="grid">
              <PickCard pick={pick} index={index} />
            </li>
          ))}
        </ul>
      )}

      {status === "failed" && (
        <div role="alert" className="flex flex-wrap items-center gap-4">
          <p className="text-[17px] text-neon-red">{message.error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className={nightButtonClasses("ghost", "sm")}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      )}

      {status === "stopped" && <p className="text-[17px] text-haze-200">You stopped this reply.</p>}

      {status === "complete" && kind && (
        <div className="flex flex-col gap-3.5 lg:flex-row lg:flex-wrap lg:gap-2.5">
          <TakeAllButton picks={picks} />
          <ul
            aria-label="Follow-up prompts"
            className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:gap-2.5 lg:px-0"
          >
            {FOLLOW_UPS[kind].map((prompt) => (
              <li key={prompt} className="flex-none">
                <button
                  type="button"
                  onClick={() => onFollowUp(prompt)}
                  disabled={followUpsDisabled}
                  className="h-11 cursor-pointer rounded-xl bg-night-700 px-5 text-base font-semibold hover:bg-night-600 disabled:cursor-not-allowed disabled:opacity-60 lg:h-12"
                >
                  {prompt}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
