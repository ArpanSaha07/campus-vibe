import { CalendarPlus, Check, Minus } from "lucide-react";
import Link from "next/link";
import { buildGoogleCalendarUrl } from "@/app/lib/google-calendar";
import { actionSentence } from "@/app/lib/planner";
import type { PlannerAction } from "@/app/types";

const linkClasses = "font-semibold underline-offset-4 hover:underline";

/**
 * One thing the planner did for you (ADR-023). A change to the account has a
 * check; one that changed nothing reads quieter. A calendar link is only
 * offered: your click is the confirmation.
 */
export default function ActionLine({ action }: { action: PlannerAction }) {
  const { type, targetKind, id, outcome, event } = action;
  const sentence = actionSentence(action);

  if (type === "calendar" && event) {
    return (
      <li className="flex items-center gap-2.5">
        <CalendarPlus className="h-5 w-5 flex-none text-neon-cyan" aria-hidden="true" />
        <a
          href={buildGoogleCalendarUrl(event, event.organizerName)}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClasses}
        >
          {sentence}
        </a>
      </li>
    );
  }
  if (outcome !== "done") {
    return (
      <li className="flex items-center gap-2.5 text-haze-200">
        <Minus className="h-5 w-5 flex-none" aria-hidden="true" />
        {sentence}
      </li>
    );
  }
  return (
    <li className="flex items-center gap-2.5">
      <Check className="h-5 w-5 flex-none text-neon-green" strokeWidth={3} aria-hidden="true" />
      <Link
        href={`/${targetKind === "club" ? "clubs" : "events"}/${encodeURIComponent(id)}`}
        className={linkClasses}
      >
        {sentence}
      </Link>
    </li>
  );
}
