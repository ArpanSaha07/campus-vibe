import type { ClubRole } from "@/app/types";

const base =
  "inline-flex items-center rounded-lg px-2.5 py-1 text-sm leading-tight font-semibold";

/**
 * Which authority the viewer holds over a club.
 *
 * Owner is filled and admin is a quiet outline, because the difference matters
 * at exactly one moment, when someone wonders why they cannot see the Add admin
 * button, and shouting it on every screen would be noise.
 *
 * A null role means a platform admin with no assignment in this club. They are
 * told so plainly, in pink: they are looking at somebody else's club, and a
 * badge that said `Club owner` would be a lie the rest of the screen then acts on.
 */
export default function ClubRoleBadge({
  role,
  className = "",
}: {
  role: ClubRole | null;
  className?: string;
}) {
  if (role === null) {
    return (
      <span className={`${base} bg-neon-pink text-night-900 ${className}`}>Platform admin</span>
    );
  }
  return role === "CLUB_OWNER" ? (
    <span className={`${base} bg-neon-lavender text-night-900 ${className}`}>Club owner</span>
  ) : (
    <span className={`${base} text-haze-100 ring-1 ring-night-400 ring-inset ${className}`}>
      Club admin
    </span>
  );
}
