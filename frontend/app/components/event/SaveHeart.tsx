"use client";

import { Heart } from "lucide-react";
import Toast from "@/app/components/ui/Toast";
import { useEventFlag } from "@/app/hooks/useEventFlag";
import type { EventInstance } from "@/app/types";

const tones = {
  pink: "bg-neon-pink text-night-900 hover:bg-neon-pink-bright",
  quiet: "bg-night-600 text-white hover:bg-night-500",
};

/** The pink heart. Filled once the event is saved. */
export default function SaveHeart({
  event,
  tone = "pink",
  className = "h-11 w-11",
}: {
  event: Pick<EventInstance, "eventId" | "title">;
  /** `quiet` for a list of rows, where a column of pink would shout. */
  tone?: "pink" | "quiet";
  className?: string;
}) {
  const { on, toggle, error, clearError } = useEventFlag(event, "saved");
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        aria-label={`Save ${event.title}`}
        className={`flex cursor-pointer items-center justify-center ${tones[tone]} ${className}`}
      >
        <Heart className={`h-5 w-5 ${on ? "fill-current" : ""}`} aria-hidden="true" />
      </button>
      <Toast message={error} onDismiss={clearError} />
    </>
  );
}
