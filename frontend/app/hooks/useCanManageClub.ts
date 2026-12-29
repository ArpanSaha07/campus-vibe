import { useAuth } from "@/app/lib/auth-context";
import { useManagedClubs } from "@/app/lib/managed-clubs-context";
import { isAdmin } from "@/app/lib/user";

/**
 * Whether to show management links for a club: its owner and admins, and platform
 * admins. Visibility only; the backend checks again on every request.
 */
export function useCanManageClub(clubId: string): boolean {
  const { user } = useAuth();
  const { roleIn } = useManagedClubs();
  return (user != null && isAdmin(user)) || roleIn(clubId) !== null;
}
