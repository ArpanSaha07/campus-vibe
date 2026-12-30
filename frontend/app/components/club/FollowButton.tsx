"use client";

import Toast from "@/app/components/ui/Toast";
import { useClubFollow } from "@/app/hooks/useClubFollow";
import type { Hue } from "@/app/lib/hues";

/** Follow, or Following in lavender. */
export default function FollowButton({
  clubId,
  name,
  hue,
  main = false,
  className = "",
}: {
  clubId: string;
  name: string;
  /** The club's tile colour, repeated on the sign up prompt. */
  hue?: Hue;
  /** Pink, for the one main action of a page. */
  main?: boolean;
  className?: string;
}) {
  const { following, toggle, busy, error, clearError } = useClubFollow(clubId, name, hue);
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={following}
        aria-label={`${following ? "Following" : "Follow"} ${name}`}
        className={`relative z-10 h-11 flex-none cursor-pointer rounded-control px-4 text-base font-bold text-night-900 transition-colors ${
          following
            ? "bg-neon-lavender hover:bg-neon-lavender-bright"
            : main
              ? "bg-neon-pink hover:bg-neon-pink-bright"
              : "bg-white hover:bg-haze-100"
        } ${className}`}
      >
        {following ? "Following" : "Follow"}
      </button>
      <Toast message={error} onDismiss={clearError} />
    </>
  );
}
