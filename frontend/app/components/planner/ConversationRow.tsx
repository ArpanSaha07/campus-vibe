"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import InitialsTile from "@/app/components/night/InitialsTile";
import { nightButtonClasses } from "@/app/components/night/NightButton";
import type { PlannerConversationSummary } from "@/app/types";

/** One saved chat. Deleting asks first, in the row's own place. */
export default function ConversationRow({
  conversation,
  image,
  active,
  onDelete,
  onNavigate,
}: {
  conversation: PlannerConversationSummary;
  /** The first event or club the chat recommended, once the chat has been opened. */
  image?: string;
  active: boolean;
  onDelete: (id: string) => Promise<void>;
  onNavigate?: () => void;
}) {
  const [step, setStep] = useState<"row" | "asking" | "deleting" | "failed">("row");
  const { id } = conversation;
  const title = conversation.title || "New chat";

  async function remove() {
    setStep("deleting");
    try {
      await onDelete(id);
    } catch {
      setStep("failed");
    }
  }

  if (step !== "row") {
    return (
      <li className="flex flex-col gap-2.5 rounded-xl bg-night-600 p-3">
        <p className="leading-snug font-semibold">Delete {title}?</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={remove}
            disabled={step === "deleting"}
            className={nightButtonClasses("pink", "sm")}
          >
            {step === "deleting" ? "Deleting" : "Delete"}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => setStep("row")}
            disabled={step === "deleting"}
            className={nightButtonClasses("midnight", "sm")}
          >
            Keep it
          </button>
        </div>
        {step === "failed" && (
          <p role="alert" className="text-[15px] text-neon-red">
            That chat could not be deleted. Try again.
          </p>
        )}
      </li>
    );
  }

  return (
    <li
      className={`flex h-[60px] items-center gap-3 rounded-xl pr-1 pl-2 ${active ? "bg-night-600" : "hover:bg-night-700"}`}
    >
      <Link
        href={`/planner/${encodeURIComponent(id)}`}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className="flex h-full min-w-0 flex-1 items-center gap-3"
      >
        <InitialsTile name={title} image={image} className="h-11 w-11 text-sm" />
        <span className={`truncate text-[17px] ${active ? "font-bold" : "font-medium"}`}>{title}</span>
      </Link>
      <button
        type="button"
        onClick={() => setStep("asking")}
        aria-label={`Delete ${title}`}
        className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl text-haze-200 hover:bg-night-500 hover:text-white"
      >
        <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
    </li>
  );
}
