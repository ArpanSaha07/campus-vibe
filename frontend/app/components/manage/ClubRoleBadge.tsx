import type { ClubRole } from "@/app/types";

/**
 * Which authority the viewer holds over a club. A null role is a platform admin
 * with no assignment in it, told so plainly: calling them Owner would be a lie
 * the rest of the screen then acts on.
 */
export default function ClubRoleBadge({
  role,
  className = "",
}: {
  role: ClubRole | null;
  className?: string;
}) {
  const [label, colour] =
    role === null
      ? ["Platform admin", "bg-neon-pink"]
      : role === "CLUB_OWNER"
        ? ["Owner", "bg-neon-lavender"]
        : ["Admin", "bg-neon-cyan"];
  return (
    <span
      className={`inline-flex min-h-[30px] flex-none items-center rounded-lg px-[11px] text-sm leading-tight font-bold whitespace-nowrap text-night-900 ${colour} ${className}`}
    >
      {label}
    </span>
  );
}
