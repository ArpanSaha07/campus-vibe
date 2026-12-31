import {
  CalendarDays,
  Crown,
  Download,
  ImagePlus,
  Mail,
  Pencil,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import {
  eventDaysBetween,
  formatEventDateLong,
  formatEventDay,
} from "@/app/lib/event-zone";
import type { Hue } from "@/app/lib/hues";
import type { ClubAuditAction, ClubAuditLog } from "@/app/types";

/** Events yellow, the import cyan, the page lavender, the team pink. */
const LOOKS: Partial<Record<ClubAuditAction, { Icon: LucideIcon; hue: Hue }>> = {
  EVENT_CREATED: { Icon: CalendarDays, hue: "yellow" },
  EVENT_UPDATED: { Icon: Pencil, hue: "yellow" },
  EVENT_DELETED: { Icon: Trash2, hue: "yellow" },
  EVENT_IMPORTED: { Icon: Download, hue: "cyan" },
  CLUB_CREATED: { Icon: Sparkles, hue: "lavender" },
  CLUB_PROPOSAL_APPROVED: { Icon: Sparkles, hue: "lavender" },
  CLUB_UPDATED: { Icon: Pencil, hue: "lavender" },
  CLUB_OFFICIAL_EMAIL_SET: { Icon: Mail, hue: "lavender" },
  CLUB_LOGO_CHANGED: { Icon: ImagePlus, hue: "lavender" },
  CLUB_PHOTOS_ADDED: { Icon: ImagePlus, hue: "lavender" },
  CLUB_PHOTO_REMOVED: { Icon: Trash2, hue: "lavender" },
  CLUB_ADMIN_INVITED: { Icon: UserPlus, hue: "pink" },
  CLUB_ADMIN_ADDED: { Icon: UserPlus, hue: "pink" },
  CLUB_ADMIN_DECLINED: { Icon: UserMinus, hue: "pink" },
  CLUB_ADMIN_REMOVED: { Icon: UserMinus, hue: "pink" },
};

/** What is left is who owns the club. */
export const lookOf = (action: ClubAuditAction) =>
  LOOKS[action] ?? { Icon: Crown, hue: "pink" as Hue };

const listFormat = new Intl.ListFormat("en-US", { type: "conjunction" });

/**
 * An entry as a sentence. Worded here and not on the server, so an entry from
 * last year reads in today's words. A metadata key is absent when there was
 * nothing to record, so every `??` is an ordinary path.
 */
export function describeActivity({ action, actorName: who, metadata }: ClubAuditLog): string {
  const target = metadata?.targetName ?? metadata?.invitedEmail ?? metadata?.targetEmail ?? "someone";
  const title = metadata?.title ?? "an event";

  switch (action) {
    case "EVENT_CREATED":
      return `${who} created ${title}`;
    case "EVENT_UPDATED":
      return `${who} edited ${title}`;
    case "EVENT_DELETED":
      return `${who} deleted ${title}`;
    case "EVENT_IMPORTED":
      return `Instagram import added ${title}`;
    case "CLUB_CREATED":
      return `${who} created the club page`;
    case "CLUB_PROPOSAL_APPROVED":
      return `${who} approved the club page`;
    case "CLUB_OWNER_INSTALLED":
      return `${who} made ${metadata?.ownerEmail ?? "someone"} the owner`;
    case "CLUB_UPDATED":
      return `${who} changed the club ${listFormat.format(metadata?.changed?.split(",") ?? ["page"])}`;
    case "CLUB_OFFICIAL_EMAIL_SET":
      return `${who} changed the official club email`;
    case "CLUB_LOGO_CHANGED":
      return `${who} changed the logo`;
    case "CLUB_PHOTOS_ADDED": {
      const count = Number(metadata?.count ?? 1);
      return `${who} added ${count === 1 ? "a photo" : `${count} photos`}`;
    }
    case "CLUB_PHOTO_REMOVED":
      return `${who} removed a photo`;
    case "CLUB_ADMIN_INVITED":
      return `${who} invited ${target}`;
    case "CLUB_ADMIN_ADDED":
      return `${who} joined the team`;
    case "CLUB_ADMIN_DECLINED":
      return `${who} turned down the invitation`;
    case "CLUB_ADMIN_REMOVED":
      return metadata?.wasInvitation === "true"
        ? `${who} cancelled the invitation for ${target}`
        : `${who} removed ${target} from the team`;
    case "OWNERSHIP_TRANSFER_REQUESTED":
      return `${who} asked ${target} to take over the club`;
    case "OWNERSHIP_TRANSFER_COMPLETED": {
      const from = metadata?.fromName ?? "The owner";
      return `${from} handed the club to ${metadata?.toName ?? who} and ${
        metadata?.outgoingBecomes === "REVOKED" ? "left the team" : "stayed as an admin"
      }`;
    }
    case "OWNERSHIP_TRANSFER_DECLINED":
      return `${who} said no to taking over the club`;
    case "OWNERSHIP_TRANSFER_CANCELLED":
      return metadata?.reason === "SUCCESSOR_REMOVED"
        ? `The handover to ${target} was called off, because they left the team`
        : `${who} took back the offer to ${target}`;
    default:
      // From a newer backend than this build. The raw name beats a blank line.
      return `${who}: ${action}`;
  }
}

/** Newest first, as they arrive, under `Today`, `Yesterday` or `Mon Jan 11`. */
export function groupByDay(
  entries: ClubAuditLog[],
  now: Date = new Date(),
): { day: string; entries: ClubAuditLog[] }[] {
  const days: { day: string; entries: ClubAuditLog[] }[] = [];
  for (const entry of entries) {
    const at = new Date(entry.createdAt);
    const ago = eventDaysBetween(at, now);
    const day =
      ago <= 0
        ? "Today"
        : ago === 1
          ? "Yesterday"
          : // The short day has no year, which stops being clear after most of one.
            ago < 300
            ? formatEventDay(at)
            : formatEventDateLong(at);
    const last = days.at(-1);
    if (last?.day === day) last.entries.push(entry);
    else days.push({ day, entries: [entry] });
  }
  return days;
}
