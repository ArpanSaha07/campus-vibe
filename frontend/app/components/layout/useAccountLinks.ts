import { useAuth } from "@/app/lib/auth-context";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { isAdmin } from "@/app/lib/user";

/** The list of settings on a phone; on desktop it goes on to the first of them. */
export const SETTINGS_HOME = "/profile/settings";

export interface AccountLink {
  label: string;
  href: string;
  /** Things waiting for an answer. */
  count?: number;
}

/**
 * Everything personal that has no place of its own in the header or tab bar.
 *
 * Club links follow the assignment list and never the token: managing a club is
 * a relationship that can end while a token still says otherwise. Invitations
 * show only while there is one, because someone invited before they managed
 * anything has no other way in than the email.
 */
export function useAccountLinks(): AccountLink[] {
  const { user, isAuthenticated } = useAuth();
  const { clubs, pendingAnswers } = useManagedClubs();
  if (!isAuthenticated) return [];

  return [
    { label: "My events", href: "/my-events" },
    { label: "My clubs", href: "/my-clubs" },
    ...(pendingAnswers > 0
      ? [{ label: "Invitations", href: "/invitations", count: pendingAnswers }]
      : []),
    ...(clubs.length > 0
      ? [
          { label: "Manage club", href: "/manage" },
          { label: "Create event", href: "/create-event" },
        ]
      : []),
    ...(user && isAdmin(user) ? [{ label: "Admin", href: "/admin" }] : []),
    { label: "My profile", href: "/profile" },
    { label: "Settings", href: SETTINGS_HOME },
  ];
}
