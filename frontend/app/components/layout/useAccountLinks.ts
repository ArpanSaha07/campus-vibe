import {
  CalendarDays,
  CirclePlus,
  LayoutDashboard,
  MailOpen,
  Settings,
  Shield,
  Ticket,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/app/lib/auth-context";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { isAdmin } from "@/app/lib/user";

/** The list of settings on a phone; on desktop it goes on to the first of them. */
export const SETTINGS_HOME = "/profile/settings";

export interface AccountLink {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Things waiting for an answer. */
  count?: number;
}

export interface AccountLinks {
  /** What every student has. */
  own: AccountLink[];
  /** Only while somebody is waiting for an answer. */
  invitations: AccountLink[];
  /** For the people who run a club, or the platform. Often empty. */
  running: AccountLink[];
  settings: AccountLink;
}

/**
 * Everything personal that has no place of its own in the header or tab bar.
 *
 * Club links follow the assignment list and never the token: managing a club is
 * a relationship that can end while a token still says otherwise. Invitations
 * show only while there is one, because someone invited before they managed
 * anything has no other way in than the email.
 */
export function useAccountLinks(): AccountLinks {
  const { user } = useAuth();
  const { clubs, pendingAnswers } = useManagedClubs();

  return {
    own: [
      { label: "My events", href: "/my-events", icon: Ticket },
      { label: "My calendar", href: "/my-calendar", icon: CalendarDays },
      { label: "My clubs", href: "/my-clubs", icon: UsersRound },
    ],
    invitations:
      pendingAnswers > 0
        ? [{ label: "Invitations", href: "/invitations", icon: MailOpen, count: pendingAnswers }]
        : [],
    running: [
      ...(clubs.length > 0
        ? [
            { label: "Manage club", href: "/manage", icon: LayoutDashboard },
            { label: "Create event", href: "/create-event", icon: CirclePlus },
          ]
        : []),
      ...(user && isAdmin(user) ? [{ label: "Admin", href: "/admin", icon: Shield }] : []),
    ],
    settings: { label: "Settings", href: SETTINGS_HOME, icon: Settings },
  };
}
